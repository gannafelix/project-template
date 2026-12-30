// Creates a project from the template: core (core/) + one stack (stacks/<name>/). See README.md.
//
//   node init.mjs <stack> --name "Project name"                    create in this repo (one just made from the template)
//   node init.mjs <stack> --name "Project name" --target <folder>  apply the standards to an existing project
//   node init.mjs --list                                           list the stacks
//   Add --slug <code-name> to choose the code name (package, image, service file); defaults to one derived from --name.
//   Add --owner <GitHub name or @org/team> for CODEOWNERS; defaults to the account logged in to gh.
//
// On an existing project it does NOT overwrite files (unless --force): it lists the skipped files to merge by hand.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const TEMPLATE_ROOT = import.meta.dirname;
const CORE_DIR = path.join(TEMPLATE_ROOT, "core");
const STACKS_DIR = path.join(TEMPLATE_ROOT, "stacks");
/**
 * Tokens in file contents. The code name has three forms: `code-name` (package, image, file), `code_name` (Rust crate,
 * module) and `CodeName` (.NET namespace, assembly).
 */
const TOKENS = {
  name: "{{PROJECT_NAME}}",
  slug: "{{SLUG}}",
  slugSnake: "{{SLUG_SNAKE}}",
  slugPascal: "{{SLUG_PASCAL}}",
  owner: "{{OWNER}}",
};
/** CODEOWNERS owner when there is no --owner and gh cannot tell: a visible placeholder to edit by hand. */
const OWNER_PLACEHOLDER = "@your-github-name";
/** File names containing this string get the code name when copied (e.g. deploy/__SLUG__.service). */
const SLUG_IN_PATH = "__SLUG__";
/** Folders and files only used to develop the template, deleted when creating a project in place. */
const TEMPLATE_ONLY = [
  "core",
  "stacks",
  "tools",
  "init.mjs",
  "update.mjs",
  "renames.mjs",
  "TEMPLATE.md",
  ".github/workflows/template.yml",
  ".github/ISSUE_TEMPLATE",
  ".github/CONTRIBUTING.md",
  ".github/SECURITY.md",
  "LICENSE",
];
/** The project records which template version it came from, so update.mjs knows the base of the three-way merge. */
export const TEMPLATE_META_FILE = ".template.json";
const STACK_MARKERS = { docs: "<!-- STACK:DOCS -->", rules: "<!-- STACK:RULES -->" };
const STACK_SECTIONS = { docs: "<!-- DOCS -->", rules: "<!-- RULES -->" };
/**
 * Stack files appended to a core file instead of overwriting it. `indent`: the dependabot fragment is written at column
 * 0 (so the formatter does not shift it); once appended it must sit under the core's `updates:` key, hence 2 spaces.
 */
const APPENDED_FILES = [
  { fragment: "dependabot.yml", destination: ".github/dependabot.yml", indent: "  " },
  { fragment: "gitignore", destination: ".gitignore", indent: "" },
];
export class InitError extends Error {}
const fail = (message) => {
  throw new InitError(message);
};

/** "Cửa hàng API" → "cua-hang-api"; strips Vietnamese accents. */
function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "cua-hang-api" → "CuaHangApi"; a part starting with a digit stays as is ("api-2" → "Api2"). */
export const pascalCase = (slug) =>
  slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

const toDestination = (relative, slug) => relative.replaceAll(SLUG_IN_PATH, slug);

function listStacks() {
  return readdirSync(STACKS_DIR).filter(
    (name) => !name.startsWith("_") && existsSync(path.join(STACKS_DIR, name, "stack.json")),
  );
}

/** Every file (relative path) in a folder, hidden ones included. A missing folder is empty: a stack's files/ and docs/ are optional. */
export function walk(dir, prefix = "") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const relative = path.join(prefix, name);
    return statSync(path.join(dir, name)).isDirectory() ? walk(path.join(dir, name), relative) : [relative];
  });
}

const PROJECT_NOTES_HEADING = "## Project notes (from before the standards were applied)";
/** Heading written by the Vietnamese version of the template: a project that has it was already merged. */
const OLD_PROJECT_NOTES_HEADING = "## Ghi chú riêng của dự án (có từ trước khi áp quy chuẩn)";

/** "/node_modules", "node_modules/" and "node_modules" mean the same for a root folder: compare without the outer "/". */
const normalizeIgnoreLine = (line) => line.trim().replace(/^\/|\/$/g, "");

/**
 * Appends the lines of `incoming` that `existing` lacks (gitignore, gitattributes), keeping existing lines and order.
 * An existing negation (`!.env.example`) is appended again if a line before it in `incoming` was appended: gitignore
 * uses the last matching line, so `.env*` appended after an old `!.env.example` would ignore the sample file too.
 */
export function appendMissingLines(existing, incoming) {
  const present = new Set(existing.split(/\r?\n/).map(normalizeIgnoreLine));
  let appendedBefore = false;
  const missing = incoming.split(/\r?\n/).filter((line) => {
    if (!line.trim()) return false;
    const isMissing = !present.has(normalizeIgnoreLine(line));
    const reapplyNegation = line.trim().startsWith("!") && appendedBefore;
    if (isMissing && !line.trim().startsWith("#")) appendedBefore = true;
    return isMissing || reapplyNegation;
  });
  // Only comments (group titles) missing: skip, appending them would just leave an empty title.
  const hasRealLine = missing.some((line) => !line.trim().startsWith("#"));
  return hasRealLine ? `${existing.trimEnd()}\n\n${missing.join("\n")}\n` : existing;
}

/**
 * Files that already exist in the target project but can be merged instead of skipped. AGENTS.md: the standards come
 * first, the old content stays at the end (it may be a block a tool generates, e.g. `next dev`, which would add it back).
 */
const MERGERS = {
  "AGENTS.md": (existing, incoming) =>
    [PROJECT_NOTES_HEADING, OLD_PROJECT_NOTES_HEADING].some((heading) => existing.includes(heading))
      ? existing
      : `${incoming.trimEnd()}\n\n${PROJECT_NOTES_HEADING}\n\n${existing.trim()}\n`,
  ".gitignore": appendMissingLines,
  ".gitattributes": appendMissingLines,
};

/** Copies file by file; a file that exists at the target is merged (if possible) or skipped (added to skipped), unless force. */
function copyTree({ from, to, force, skipped, slug }) {
  for (const relative of walk(from)) {
    const destination = path.join(to, toDestination(relative, slug));
    if (existsSync(destination) && !force) {
      const merge = MERGERS[relative];
      if (merge) {
        const incoming = readFileSync(path.join(from, relative), "utf8");
        writeFileSync(destination, merge(readFileSync(destination, "utf8"), incoming));
      } else {
        skipped.push(path.relative(process.cwd(), destination));
      }
      continue;
    }
    mkdirSync(path.dirname(destination), { recursive: true });
    cpSync(path.join(from, relative), destination);
  }
}

/** Splits AGENTS.stack.md into DOCS (table rows) and RULES. */
function readStackAgents(stackDir) {
  const text = readFileSync(path.join(stackDir, "AGENTS.stack.md"), "utf8");
  const docsAt = text.indexOf(STACK_SECTIONS.docs);
  const rulesAt = text.indexOf(STACK_SECTIONS.rules);
  if (docsAt < 0 || rulesAt < docsAt) fail("AGENTS.stack.md must have <!-- DOCS --> and then <!-- RULES -->.");
  return {
    docs: text.slice(docsAt + STACK_SECTIONS.docs.length, rulesAt).trim(),
    rules: text.slice(rulesAt + STACK_SECTIONS.rules.length).trim(),
  };
}

function mergeAgents({ target, stackDir }) {
  const file = path.join(target, "AGENTS.md");
  if (!existsSync(file)) return;
  const sections = readStackAgents(stackDir);
  // The stack's rows must touch the last row of the core's table: formatters like to add a blank line before the comment,
  // and with a blank line in between markdown splits them into a second table without a header.
  const merged = readFileSync(file, "utf8")
    .replace(new RegExp(`\\n\\s*${STACK_MARKERS.docs}`), `\n${sections.docs}`)
    .replace(STACK_MARKERS.rules, sections.rules);
  writeFileSync(file, merged);
}

function appendStackFragments({ target, stackDir }) {
  for (const { fragment, destination, indent } of APPENDED_FILES) {
    const source = path.join(stackDir, fragment);
    if (!existsSync(source)) continue;
    const file = path.join(target, destination);
    const lines = readFileSync(source, "utf8").trimEnd().split("\n");
    const indented = lines.map((line) => (line ? indent + line : line)).join("\n");
    if (!existsSync(file)) {
      writeFileSync(file, `${indented}\n`);
      continue;
    }
    const current = readFileSync(file, "utf8");
    // gitignore: only append missing lines (existing projects usually have node_modules/…). dependabot: the whole block once.
    if (fragment === "gitignore") writeFileSync(file, appendMissingLines(current, indented));
    else if (!current.includes(indented.trim())) writeFileSync(file, `${current.trimEnd()}\n\n${indented}\n`);
  }
}

/**
 * Merges an existing package.json with the stack's needs:
 * - `wanted` (stack.json → packageJson): adds missing keys. A key with a different value is kept (the project may have
 *   its reasons) and returned in `conflicts` to merge by hand.
 * - `required` (stack.json → packageJsonRequired): always set, because the stack's tools do not work with the old value
 *   (e.g. Vitest needs a newer @types/node than create-next-app installs). Changes are returned in `changed`.
 */
function mergePackageJson({ target, wanted, required }) {
  const file = path.join(target, "package.json");
  const result = { conflicts: [], changed: [] };
  if (!existsSync(file) || !(wanted || required)) return result;
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  for (const [section, entries] of Object.entries(wanted ?? {})) {
    pkg[section] ??= {};
    for (const [key, value] of Object.entries(entries)) {
      if (!(key in pkg[section])) pkg[section][key] = value;
      else if (pkg[section][key] !== value) {
        result.conflicts.push(`${section}.${key}: is "${pkg[section][key]}", standard is "${value}"`);
      }
    }
  }
  for (const [section, entries] of Object.entries(required ?? {})) {
    pkg[section] ??= {};
    for (const [key, value] of Object.entries(entries)) {
      if (pkg[section][key] === value) continue;
      result.changed.push(`${section}.${key}: "${pkg[section][key] ?? "(not set)"}" → "${value}"`);
      pkg[section][key] = value;
    }
  }
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  return result;
}

/** Replaces tokens in the files just copied. Binary files (containing a 0 byte, e.g. fonts) are skipped. */
function fillTokens({ target, files, values }) {
  for (const relative of files) {
    const file = path.join(target, relative);
    if (!existsSync(file)) continue;
    const buffer = readFileSync(file);
    if (buffer.includes(0)) continue;
    const text = buffer.toString("utf8");
    const filled = Object.entries(TOKENS).reduce((result, [key, token]) => result.replaceAll(token, values[key]), text);
    if (filled !== text) writeFileSync(file, filled);
  }
}

/** Enables the core's git hooks (.githooks): no husky needed, so it works for every stack. */
function enableGitHooks(target) {
  if (!existsSync(path.join(target, ".git"))) return false;
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], { cwd: target });
  return true;
}

const toPosix = (file) => file.replaceAll("\\", "/");
const git = (args) =>
  execFileSync("git", args, { cwd: TEMPLATE_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/**
 * Template version in use: commit and tree. A repo made with "Use this template" has a different commit from the template
 * but the same tree, so update.mjs can find the base commit by tree. `ownFiles`: files the project had before (skipped
 * by init); update never merges into them.
 */
function writeTemplateMeta({ target, stack, name, slug, owner, ownFiles }) {
  let version = null;
  let tree = null;
  try {
    version = git(["rev-parse", "HEAD"]);
    tree = git(["rev-parse", "HEAD^{tree}"]);
    if (git(["status", "--porcelain"]))
      console.log("! The template has uncommitted changes: later updates will use the HEAD commit as the base.");
  } catch {
    console.log("! The template is not a git repo: its version cannot be recorded, updates will need --from.");
  }
  const meta = { version, tree, stack, name, slug, owner, ownFiles };
  writeFileSync(
    path.join(target, TEMPLATE_META_FILE),
    `${JSON.stringify(meta, null, 2)}
`,
  );
}

function removeTemplateFiles() {
  for (const entry of TEMPLATE_ONLY) {
    rmSync(path.join(TEMPLATE_ROOT, entry), { recursive: true, force: true });
  }
}

/** CODEOWNERS owner: --owner, else the account logged in to gh, else the placeholder. */
function resolveOwner(option) {
  if (option) return option.startsWith("@") ? option : `@${option}`;
  try {
    const login = execFileSync("gh", ["api", "user", "--jq", ".login"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (login) return `@${login}`;
  } catch {
    // No gh, or not logged in: fall through to the placeholder.
  }
  return OWNER_PLACEHOLDER;
}

function init({ stack, name, slug: slugOption, owner: ownerOption, target, force }) {
  if (!listStacks().includes(stack)) fail(`No stack "${stack}". Available: ${listStacks().join(", ")}`);
  if (!name) fail('Missing --name "Project name".');
  const slug = slugOption ?? slugify(name);
  if (!/^[a-z][a-z0-9-]*$/.test(slug))
    fail(`Invalid code name "${slug}": use lowercase letters, digits and hyphens, starting with a letter.`);
  const owner = resolveOwner(ownerOption);
  const inPlace = path.resolve(target) === TEMPLATE_ROOT;
  if (existsSync(path.join(target, "stack.json")) && !force)
    fail(`${target} already has stack.json (init already ran).`);

  const stackDir = path.join(STACKS_DIR, stack);
  const skipped = [];
  // Creating in place: the template's README is replaced by the project's, so always overwrite.
  copyTree({ from: CORE_DIR, to: target, force: force || inPlace, skipped, slug });
  copyTree({ from: path.join(stackDir, "files"), to: target, force: force || inPlace, skipped, slug });
  copyTree({ from: path.join(stackDir, "docs"), to: path.join(target, "docs", "stack"), force, skipped, slug });
  cpSync(path.join(stackDir, "stack.json"), path.join(target, "stack.json"));
  mergeAgents({ target, stackDir });
  appendStackFragments({ target, stackDir });
  const stackConfig = JSON.parse(readFileSync(path.join(stackDir, "stack.json"), "utf8"));
  const packageResult = mergePackageJson({
    target,
    wanted: stackConfig.packageJson,
    required: stackConfig.packageJsonRequired,
  });

  // Only replace tokens in files just copied (skipped files belong to the project and stay as they are).
  const written = [...walk(CORE_DIR), ...walk(path.join(stackDir, "files"))]
    .map((relative) => toDestination(relative, slug))
    .filter((relative) => !skipped.includes(path.relative(process.cwd(), path.join(target, relative))));
  fillTokens({
    target,
    files: [...written, "AGENTS.md", "README.md"],
    values: { name, slug, slugSnake: slug.replaceAll("-", "_"), slugPascal: pascalCase(slug), owner },
  });
  writeTemplateMeta({
    target,
    stack,
    name,
    slug,
    owner,
    ownFiles: skipped.map((file) => toPosix(path.relative(target, path.resolve(file)))),
  });
  const hooksOn = enableGitHooks(target);
  if (inPlace) removeTemplateFiles();

  const { commands } = stackConfig;
  console.log(`Created "${name}" with stack ${stack} in ${target}`);
  if (skipped.length)
    console.log(`! Skipped ${skipped.length} existing files (merge by hand):\n  ${skipped.join("\n  ")}`);
  const { conflicts, changed } = packageResult;
  if (changed.length) console.log(`package.json upgraded (required by the stack):\n  ${changed.join("\n  ")}`);
  if (conflicts.length)
    console.log(
      `! package.json differs from the standard in ${conflicts.length} places (merge by hand):\n  ${conflicts.join("\n  ")}`,
    );
  if (owner === OWNER_PLACEHOLDER)
    console.log(
      `! CODEOWNERS still has ${OWNER_PLACEHOLDER}: edit .github/CODEOWNERS by hand (or rerun with --owner).`,
    );
  if (!hooksOn) console.log("! Not a git repo yet: after git init, run git config core.hooksPath .githooks");
  // Format once after installing: AGENTS.md just got the stack's rows, so its table is not aligned yet.
  const steps = [commands.install, commands.format, commands.check, "first commit"].filter(Boolean);
  console.log(`Next: ${steps.join("  →  ")}`);
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      name: { type: "string" },
      slug: { type: "string" },
      owner: { type: "string" },
      target: { type: "string", default: TEMPLATE_ROOT },
      force: { type: "boolean", default: false },
      list: { type: "boolean", default: false },
    },
  });

  try {
    if (values.list) {
      console.log(listStacks().join("\n"));
    } else {
      init({
        stack: positionals[0],
        name: values.name,
        slug: values.slug,
        owner: values.owner,
        target: path.resolve(values.target),
        force: values.force,
      });
    }
  } catch (error) {
    if (!(error instanceof InitError)) throw error;
    console.error(`${error.message}`);
    process.exit(1);
  }
}

// Runs the CLI only when called directly; update.mjs imports the functions above.
if (import.meta.main) main();
