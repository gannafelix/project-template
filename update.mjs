// Updates the standards of a project created from the template, keeping the project's own changes. See README.md.
//
//   node ../project-template/update.mjs --target <project>               from the version recorded in .template.json
//   node ../project-template/update.mjs --target <project> --from <sha>  choose the base version yourself
//
// How: renders the template at the old and the current version into two temp folders (each with its own init.mjs), then
// three-way merges file by file into the project with `git merge-file`:
//   - the project did not change the file     → takes the new version
//   - both the project and the template did   → merged; overlapping edits get <<<<<<< conflict markers and are reported
//   - the template added a file               → copied in
// A project whose known issues are still a table (before one file per issue) gets it split into files first: splitBooks.
// Never touched: files the project had before (ownFiles), README.md. The project must be clean (committed) so you can
// review the diff afterwards.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { BOOKS, splitTables } from "./core/scripts/known-issues.mjs";
import { appendMissingLines, InitError, TEMPLATE_META_FILE, walk } from "./init.mjs";
import { renamePath, renameProjectText, renameStatuses, renameTemplateText } from "./renames.mjs";

const TEMPLATE_ROOT = import.meta.dirname;
/** Never merged: README belongs to the project; .template.json is rewritten at the end. */
const NEVER_MERGED = new Set(["README.md", TEMPLATE_META_FILE]);
/** Merged by appending missing lines: projects usually have their own lines in between, so a three-way merge conflicts for nothing. */
const LINE_MERGED = new Set([".gitignore", ".gitattributes"]);
/**
 * Registers (requests, business rules, ADRs): the text is the template's, the table rows are the project's. A three-way
 * merge tends to conflict because project rows sit right under the table header the template just changed, so take the
 * new version and put the rows back.
 */
const REGISTERS = new Set(["docs/10-requirements-log.md", "docs/14-business-rules.md", "docs/decisions/README.md"]);
const REGISTER_ROW = /^\|\s*(REQ|BR|ADR)-\d/;

/** The template's new version with the project's rows inserted right under the last table's separator (project order kept). */
export function mergeRegister(mine, next) {
  const lines = next.replace(/\n+$/, "").split("\n");
  const templateRows = new Set(lines.filter((line) => REGISTER_ROW.test(line)));
  const rows = mine.split("\n").filter((line) => REGISTER_ROW.test(line) && !templateRows.has(line));
  if (!rows.length) return next;
  const separator = lines.findLastIndex((line) => /^\|\s*:?-{3,}/.test(line));
  if (separator === -1) return `${lines.join("\n")}\n\n${rows.join("\n")}\n`;
  lines.splice(separator + 1, 0, ...rows);
  return `${lines.join("\n")}\n`;
}

const fail = (message) => {
  throw new InitError(message);
};

const git = (args, cwd = TEMPLATE_ROOT, env = process.env) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const toPosix = (file) => file.replaceAll("\\", "/");

function readMeta(project) {
  const file = path.join(project, TEMPLATE_META_FILE);
  if (!existsSync(file))
    fail(
      `${project} has no ${TEMPLATE_META_FILE}: create it by hand (stack, name, slug, ownFiles), then run with --from.`,
    );
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Base commit: --from, else the commit in .template.json, else the template commit with the same tree ("Use this template" repos). */
function resolveBase({ from, meta }) {
  const candidate = from ?? meta.version;
  if (candidate && spawnSync("git", ["cat-file", "-e", `${candidate}^{commit}`], { cwd: TEMPLATE_ROOT }).status === 0) {
    return git(["rev-parse", candidate]);
  }
  if (meta.tree) {
    const match = git(["log", "--format=%H %T"])
      .split("\n")
      .find((line) => line.endsWith(` ${meta.tree}`));
    if (match) return match.split(" ")[0];
  }
  return fail(
    "Base version not found in the template's history. Pass --from <sha> (a commit near the day the project was created).",
  );
}

/** Exports the template at a commit to a folder through a temp index: the template's index and working tree stay untouched. */
function exportVersion({ commit, destination, work }) {
  const env = { ...process.env, GIT_INDEX_FILE: path.join(work, "index") };
  git(["read-tree", commit], TEMPLATE_ROOT, env);
  git(["checkout-index", "-a", `--prefix=${toPosix(destination)}/`], TEMPLATE_ROOT, env);
}

/** Renders the template into `output` with that version's own init.mjs. The project's package.json goes along so init merges scripts. */
function render({ templateDir, meta, output, project }) {
  mkdirSync(output, { recursive: true });
  const packageJson = path.join(project, "package.json");
  if (existsSync(packageJson)) cpSync(packageJson, path.join(output, "package.json"));
  const initFile = path.join(templateDir, "init.mjs");
  const args = [initFile, meta.stack, "--name", meta.name, "--target", output];
  // Older template versions have no --slug; passing it would fail.
  const initSource = readFileSync(initFile, "utf8");
  if (meta.slug && initSource.includes("slug: {")) args.push("--slug", meta.slug);
  // No owner in meta (project created before CODEOWNERS existed): init asks gh, like for a new project.
  if (meta.owner && initSource.includes("owner: {")) args.push("--owner", meta.owner);
  execFileSync(process.execPath, args, { cwd: output, stdio: "pipe" });
}

const read = (file) => (existsSync(file) ? readFileSync(file) : null);

/** Merges one file; returns the kind of result for the report. */
function mergeFile({ relative, project, baseOut, newOut }) {
  const target = path.join(project, relative);
  const [mine, base, next] = [target, path.join(baseOut, relative), path.join(newOut, relative)].map(read);
  if (!next) return base && mine ? "removed" : "same";
  if (!mine) {
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, next);
    return "added";
  }
  if (mine.equals(next)) return "same";
  // The template did not change this file between the two versions: any difference is the project's own, keep it.
  if (base?.equals(next)) return "same";
  if (REGISTERS.has(relative)) {
    const merged = mergeRegister(mine.toString("utf8"), next.toString("utf8"));
    if (merged === mine.toString("utf8")) return "same";
    writeFileSync(target, merged);
    return "updated";
  }
  if (LINE_MERGED.has(relative)) {
    const merged = appendMissingLines(mine.toString("utf8"), next.toString("utf8"));
    if (merged === mine.toString("utf8")) return "same";
    writeFileSync(target, merged);
    return "updated";
  }
  if (base && mine.equals(base)) {
    writeFileSync(target, next);
    return "updated";
  }
  if (next.includes(0) || mine.includes(0)) return "conflict";
  // No base (a new template file the project already has): merge against an empty base, so every difference is a conflict.
  const baseFile = base ? path.join(baseOut, relative) : path.join(baseOut, ".empty");
  if (!base) writeFileSync(baseFile, "");
  const result = spawnSync("git", [
    "merge-file",
    "-L",
    "project",
    "-L",
    "old template",
    "-L",
    "new template",
    target,
    baseFile,
    path.join(newOut, relative),
  ]);
  if (result.status === null || result.status < 0) fail(`git merge-file failed on ${relative}`);
  return result.status === 0 ? "merged" : "conflict";
}

/** Rewrites a text file through `transform`; returns true if the content changed. Binary files are skipped. */
function rewrite(file, transform) {
  const buffer = readFileSync(file);
  if (buffer.includes(0)) return false;
  const text = buffer.toString("utf8");
  const next = transform(text);
  if (next === text) return false;
  writeFileSync(file, next);
  return true;
}

/**
 * Projects created while the template still had Vietnamese names (docs/10-nhat-ky-yeu-cau.md, the dac-ta skill, YC/NV
 * codes…): moves them to the new names per renames.mjs, both in the project and in the rendered old template (baseOut),
 * so the three-way merge compares the same paths and contents. Template files get every rename; the project's own files
 * only get full paths and numbered codes (a short name like "bao-mat" may be an app route). Does nothing if the old
 * template version already uses the new names.
 * @returns {{ moved: string[], edited: string[] }}
 */
export function migrateNames({ project, baseOut, meta }) {
  const baseFiles = walk(baseOut).map(toPosix);
  if (!baseFiles.some((file) => renamePath(file) !== file)) return migrateStatuses(project);

  const templateOwned = new Set();
  for (const file of baseFiles) {
    const next = renamePath(file);
    templateOwned.add(next);
    if (next !== file) {
      mkdirSync(path.dirname(path.join(baseOut, next)), { recursive: true });
      renameSync(path.join(baseOut, file), path.join(baseOut, next));
    }
    rewrite(path.join(baseOut, next), renameTemplateText);
  }

  const tracked = () => git(["ls-files"], project).split("\n").filter(Boolean);
  const moved = [];
  for (const file of tracked()) {
    const next = renamePath(file);
    if (next === file || existsSync(path.join(project, next))) continue;
    mkdirSync(path.dirname(path.join(project, next)), { recursive: true });
    git(["mv", file, next], project);
    moved.push(`${file} → ${next}`);
  }
  const edited = tracked().filter((file) =>
    rewrite(path.join(project, file), templateOwned.has(file) ? renameTemplateText : renameProjectText),
  );
  if (meta.ownFiles) meta.ownFiles = meta.ownFiles.map(renamePath);
  const statuses = migrateStatuses(project);
  return { moved, edited: [...new Set([...edited, ...statuses.edited])] };
}

/**
 * Vietnamese statuses in the project's tables (docs/10, docs/14, the ADR table) to English. Also runs when file names are
 * already new: a project updated to the renamed but untranslated version still has old statuses. No old status, no change.
 */
function migrateStatuses(project) {
  const files = git(["ls-files"], project).split("\n").filter(Boolean);
  const edited = files.filter((file) => rewrite(path.join(project, file), (text) => renameStatuses(file, text)));
  return { moved: [], edited };
}

/** Splits a table-style book in `root` into <CODE>.md files. Returns the file names, empty if the book is not a table. */
function splitBook(root, { page, dir }) {
  const pageFile = path.join(root, page);
  const target = path.join(root, dir);
  // The folder exists, so it was already converted: check-docs reports any leftover table row, leave it alone.
  if (!existsSync(pageFile) || existsSync(target)) return [];
  const { entries, rest } = splitTables(readFileSync(pageFile, "utf8"));
  if (!entries.length) return [];
  mkdirSync(target, { recursive: true });
  const names = new Set();
  for (const { id, content } of entries) {
    // The project reused a code by mistake: still one file per issue (W6-2.md); check-docs flags the name to renumber.
    let name = `${id}.md`;
    for (let copy = 2; names.has(name); copy++) name = `${id}-${copy}.md`;
    names.add(name);
    writeFileSync(path.join(target, name), content);
  }
  writeFileSync(pageFile, rest);
  return [...names];
}

/**
 * Splits the tables in both the rendered old template and the project, so each issue is three-way merged like a normal
 * file: issues the project added or edited are kept. Runs after migrateNames (the books already have their new names).
 */
function splitBooks({ project, baseOut, newOut, ownFiles }) {
  for (const book of BOOKS) {
    if (ownFiles.has(book.page) || !existsSync(path.join(newOut, book.dir))) continue;
    const base = new Set(splitBook(baseOut, book));
    if (!base.size) continue;
    const mine = splitBook(project, book);
    const own = mine.filter((name) => !base.has(name)).join(", ") || "none";
    console.log(`Split ${book.page} into ${mine.length} files in ${book.dir}/ (added by the project: ${own})`);
  }
}

/** An issue the project deleted (in the base, not in the project): do not add it back on every update. */
const isDeletedEntry = ({ relative, project, baseOut }) =>
  BOOKS.some(({ dir }) => relative.startsWith(`${dir}/`)) &&
  existsSync(path.join(baseOut, relative)) &&
  !existsSync(path.join(project, relative));

function printMigration({ moved, edited }) {
  if (!moved.length && !edited.length) return;
  console.log(
    `\nMoved to English names (renames.mjs): ${moved.length} files renamed, ${edited.length} files with old names updated.`,
  );
  for (const line of moved) console.log(`  ${line}`);
  console.log(
    "  YC-/NV- codes in the code are now REQ-/BR-. Rerun scripts/protect-branches.mjs to rename the ruleset.",
  );
}

function update({ target, from }) {
  const project = path.resolve(target);
  if (git(["status", "--porcelain"], project))
    fail("The project has uncommitted changes. Commit first so you can review the diff after updating.");
  const meta = readMeta(project);
  const baseCommit = resolveBase({ from, meta });
  const newCommit = git(["rev-parse", "HEAD"]);
  if (git(["status", "--porcelain"]))
    console.log("! The template has uncommitted changes: using the working tree version.");

  const work = mkdtempSync(path.join(os.tmpdir(), "template-update-"));
  try {
    const baseTemplate = path.join(work, "base-template");
    exportVersion({ commit: baseCommit, destination: baseTemplate, work });
    const baseOut = path.join(work, "base");
    const newOut = path.join(work, "new");
    render({ templateDir: baseTemplate, meta, output: baseOut, project });
    render({ templateDir: TEMPLATE_ROOT, meta, output: newOut, project });
    const migration = migrateNames({ project, baseOut, meta });

    const ownFiles = new Set(meta.ownFiles ?? []);
    splitBooks({ project, baseOut, newOut, ownFiles });
    const files = new Set([...walk(baseOut), ...walk(newOut)].map(toPosix));
    const report = { added: [], updated: [], merged: [], conflict: [], removed: [] };
    for (const relative of [...files].sort()) {
      if (NEVER_MERGED.has(relative) || ownFiles.has(relative) || relative === ".empty") continue;
      if (isDeletedEntry({ relative, project, baseOut })) continue;
      const kind = mergeFile({ relative, project, baseOut, newOut });
      if (kind !== "same") report[kind].push(relative);
    }

    const newMeta = { ...meta, version: newCommit, tree: git(["rev-parse", "HEAD^{tree}"]) };
    // Keep the key order init writes, so the diff only shows the changed values.
    const ordered = { version: newMeta.version, tree: newMeta.tree, ...newMeta };
    writeFileSync(path.join(project, TEMPLATE_META_FILE), `${JSON.stringify(ordered, null, 2)}\n`);
    printMigration(migration);
    printReport({ report, baseCommit, newCommit });
    printProjectChecks(project);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/**
 * Core checks that run in the project's CI (tests.yml). A new version may add rules the old code does not meet yet: report
 * it here so it is fixed in the same update, instead of a surprise red CI on the next feature PR.
 */
const PROJECT_CHECKS = ["scripts/check-docs.mjs", "scripts/check-boundaries.mjs"];
const CHECK_TIMEOUT_MS = 60_000;

function printProjectChecks(project) {
  const results = PROJECT_CHECKS.filter((script) => existsSync(path.join(project, script))).map((script) => {
    const result = spawnSync(process.execPath, [script], { cwd: project, encoding: "utf8", timeout: CHECK_TIMEOUT_MS });
    // Could not run (timeout, spawn error): say so, so it is not mistaken for a rule violation.
    const output = result.error
      ? `Could not run: ${result.error.message}`
      : `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
    return { script, ok: result.status === 0, output };
  });
  if (!results.length) return;
  console.log("\nProject checks against the new rules (CI runs them on every PR):");
  for (const { script, ok, output } of results)
    console.log(`  ${ok ? "OK    " : "FAILED"} ${script}\n    ${output.replaceAll("\n", "\n    ")}`);
  if (results.some(({ ok }) => !ok))
    console.log(
      "  Fix the errors above in this same update (usually: add a README.md and a map row for a feature folder).",
    );
}

function printReport({ report, baseCommit, newCommit }) {
  const labels = {
    added: "Added",
    updated: "Took the new version (not changed by the project)",
    merged: "Three-way merged, no conflict",
    conflict: "CONFLICT: fix the <<<<<<< … >>>>>>> places by hand",
    removed: "Removed from the template (check whether the project should delete them)",
  };
  console.log(`Template update ${baseCommit.slice(0, 7)} → ${newCommit.slice(0, 7)}`);
  for (const [kind, label] of Object.entries(labels)) {
    if (report[kind].length) console.log(`\n${label} (${report[kind].length}):\n  ${report[kind].join("\n  ")}`);
  }
  console.log("\nNext: git diff → fix conflicts → format → commands.check → commit.");
}

function main() {
  const { values } = parseArgs({ options: { target: { type: "string" }, from: { type: "string" } } });
  try {
    if (!values.target) fail("Missing --target <project folder>.");
    update({ target: values.target, from: values.from });
  } catch (error) {
    if (!(error instanceof InitError)) throw error;
    console.error(`${error.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
