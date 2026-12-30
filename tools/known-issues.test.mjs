// Tests the one-file-per-issue books (core/scripts/known-issues.mjs) and how update.mjs splits old table-style books.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { BOOKS, bookErrors, readEntries, search, splitTables } from "../core/scripts/known-issues.mjs";

const TEMPLATE_ROOT = path.resolve(import.meta.dirname, "..");
const CORE = path.join(TEMPLATE_ROOT, "core");
const HEADER = "| # | Symptom | Cause | Fix | Prevention |\n| --- | --- | --- | --- | --- |";
const HEADER_VI = "| #   | Triệu chứng | Nguyên nhân | Cách xử lý | Phòng tránh |\n| --- | --- | --- | --- | --- |";

function tempDir(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "known-issues-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function write(root, file, text) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
}

const entryText = (id) => `# ${id}: x\n\n- **Cause:** a\n- **Fix:** b\n- **Prevention:** [Remember] c\n`;

test("splitTables: table rows become issues, `\\|` in a cell becomes |, text outside tables stays", () => {
  const { entries, rest } = splitTables(
    `# Book\n\n${HEADER}\n| W1  | bad \`a \\| b\`   | why | how | [Remember] |\n\nEnd\n`,
  );
  assert.deepEqual(entries, [
    {
      id: "W1",
      content: "# W1: bad `a | b`\n\n- **Cause:** why\n- **Fix:** how\n- **Prevention:** [Remember]\n",
    },
  ]);
  assert.equal(rest, "# Book\n\n\nEnd\n");
});

test("splitTables: a Vietnamese table keeps its Vietnamese labels", () => {
  const [entry] = splitTables(`${HEADER_VI}\n| A1 | lỗi | vì | sửa | [Ghi nhớ] |`).entries;
  assert.equal(
    entry.content,
    "# A1: lỗi\n\n- **Nguyên nhân:** vì\n- **Cách sửa:** sửa\n- **Phòng tránh:** [Ghi nhớ]\n",
  );
});

test("splitTables: other tables and rows with a wrong cell count are not lost", () => {
  const other = "| Code | Group |\n| --- | --- |\n| W | Shell |";
  assert.equal(splitTables(other).rest, other);
  const { entries, rest } = splitTables(`${HEADER}\n| W1 | missing cells |`);
  assert.equal(entries.length, 0);
  assert.equal(rest, "| W1 | missing cells |");
});

test("search: a whole error message, keywords, a code, text without accents", () => {
  const entries = readEntries(CORE);
  assert.equal(search(entries, "Error: listen EADDRINUSE: address already in use :::3000")[0].id, "W9");
  assert.deepEqual(
    search(entries, "d5").map(({ id }) => id),
    ["D5"],
  );
  assert.deepEqual(search(entries, "khongcotrongso"), []);
  assert.deepEqual(search(entries, "???"), []);
  const vietnamese = [
    { id: "W1", text: "# W1: Trùng cổng" },
    { id: "W2", text: "# W2: Đổi tên" },
  ];
  assert.deepEqual(search(vietnamese, "trung cong"), [vietnamese[0]]);
  assert.deepEqual(search(vietnamese, "ĐỔI"), [vietnamese[1]]);
});

test("bookErrors: bad name, heading not matching the code, missing field, leftover row; accepts Vietnamese labels", (t) => {
  const root = tempDir(t);
  write(root, "docs/known-issues/W1.md", entryText("W1"));
  write(root, "docs/known-issues/A1.md", splitTables(`${HEADER_VI}\n| A1 | a | b | c | d |`).entries[0].content);
  write(root, "docs/stack/known-issues/W1.md", entryText("W1")); // the two books number separately: not a duplicate
  assert.deepEqual(bookErrors(root), []);

  write(root, "docs/known-issues/W1-2.md", entryText("W1"));
  write(root, "docs/known-issues/W2.md", entryText("W3"));
  write(root, "docs/known-issues/W4.md", "# W4: x\n\n- **Cause:** a\n");
  write(root, "docs/09-known-issues.md", `${HEADER}\n| W5 | a | b | c | d |\n`);
  const errors = bookErrors(root);
  assert.equal(errors.length, 4);
  for (const expected of [
    /W1-2\.md: the file name/,
    /heading must be "# W2/,
    /W4\.md: missing.*Fix.*Prevention/,
    /W5 is still/,
  ])
    assert.match(errors.join("\n"), expected);
});

test("the books of the core and every stack are well formed", (t) => {
  assert.deepEqual(bookErrors(CORE), []);
  for (const stack of readdirSync(path.join(TEMPLATE_ROOT, "stacks"))) {
    const docs = path.join(TEMPLATE_ROOT, "stacks", stack, "docs");
    if (!existsSync(docs)) continue;
    const root = tempDir(t);
    cpSync(docs, path.join(root, "docs", "stack"), { recursive: true });
    assert.deepEqual(bookErrors(root), [], stack);
    assert.ok(readEntries(root).length, `${stack} has no issues`);
  }
});

const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

const { page: PAGE, dir: DIR } = BOOKS[0];
/** Old name of the book, joined from two halves like in tools/renames.test.mjs. */
const OLD_PAGE = "docs/09-loi-thuong-" + "gap.md";
const row = (id, symptom, fix = "sửa") => `| ${id} | ${symptom} | vì | ${fix} | [Ghi nhớ] |`;

test("update: an old project (Vietnamese names, table-style book) is split; added, edited and deleted issues are respected", (t) => {
  // Old template: book with a Vietnamese name, table style, 4 issues. New one: a file per issue, W5 used for a new issue.
  const template = path.join(tempDir(t), "template");
  const skipped = new Set([".git", "node_modules", "target"]);
  cpSync(TEMPLATE_ROOT, template, { recursive: true, filter: (source) => !skipped.has(path.basename(source)) });
  const newPage = readFileSync(path.join(template, "core", PAGE), "utf8");
  rmSync(path.join(template, "core", DIR), { recursive: true });
  rmSync(path.join(template, "core", PAGE));
  const oldRows = [row("W1", "một"), row("W2", "hai"), row("W3", "ba"), row("W4", "bốn")];
  write(template, `core/${OLD_PAGE}`, `# Sổ\n\n## 1. Shell\n\n${HEADER_VI}\n${oldRows.join("\n")}\n`);
  git(template, "init", "-q");
  git(template, "config", "core.autocrlf", "false");
  git(template, "add", "-A");
  git(template, "commit", "-qm", "old");

  const project = path.join(tempDir(t), "du-an");
  mkdirSync(project);
  git(project, "init", "-q");
  git(project, "config", "core.autocrlf", "false");
  const node = (...args) => spawnSync(process.execPath, args, { cwd: project, encoding: "utf8" });
  const update = () => node(path.join(template, "update.mjs"), "--target", ".");
  const commit = (message) => {
    git(project, "add", "-A");
    git(project, "commit", "-qm", message);
  };
  const initResult = node(
    path.join(template, "init.mjs"),
    "rust-axum",
    "--name",
    "Thu",
    "--owner",
    "@t",
    "--target",
    ".",
  );
  assert.equal(initResult.status, 0, initResult.stderr);
  // init points core.hooksPath at the stack's hooks (cargo fmt, possibly through Docker): not part of this case.
  git(project, "config", "core.hooksPath", ".git/hooks");
  // The project edits W2, deletes W4, adds W5, and adds W6 twice (duplicate code).
  const own = [row("W5", "lỗi riêng"), row("W6", "sáu"), row("W6", "sáu nữa")].join("\n");
  const mine = readFileSync(path.join(project, OLD_PAGE), "utf8")
    .replace(oldRows[1], row("W2", "hai", "cách của dự án"))
    .replace(oldRows[3], own);
  writeFileSync(path.join(project, OLD_PAGE), mine);
  commit("project");

  rmSync(path.join(template, "core", OLD_PAGE));
  write(template, `core/${PAGE}`, newPage);
  const newRows = [row("W1", "một", "sửa mới"), row("W2", "hai"), row("W3", "ba"), row("W4", "bốn"), row("W5", "mới")];
  for (const { id, content } of splitTables(newRows.join("\n")).entries)
    write(template, `core/${DIR}/${id}.md`, content);
  git(template, "add", "-A");
  git(template, "commit", "-qm", "new");

  const result = update();
  assert.equal(result.status, 0, result.stderr);
  const names = readdirSync(path.join(project, DIR)).sort();
  assert.deepEqual(names, ["W1.md", "W2.md", "W3.md", "W5.md", "W6-2.md", "W6.md"]);
  const issue = (name) => readFileSync(path.join(project, DIR, name), "utf8");
  assert.match(issue("W1.md"), /sửa mới/, "an issue the project did not touch takes the new version");
  assert.match(issue("W2.md"), /cách của dự án/, "an issue the project edited is kept");
  assert.match(
    issue("W5.md"),
    /<<<<<<<[^]*lỗi riêng[^]*mới[^]*>>>>>>>/,
    "same code as the template: conflict, both kept",
  );
  assert.match(issue("W6-2.md"), /sáu nữa/);
  assert.match(result.stdout, /CONFLICT[^]*docs\/known-issues\/W5\.md/);
  assert.match(result.stdout, /added by the project: W5\.md, W6\.md, W6-2\.md/);
  assert.match(result.stdout, /W6-2\.md: the file name must be the issue code/);
  assert.ok(!existsSync(path.join(project, OLD_PAGE)));

  // Run again after converting: nothing changes, and the deleted issue (W4) does not come back.
  commit("update");
  const again = update();
  assert.equal(again.status, 0, again.stderr);
  assert.equal(git(project, "status", "--porcelain"), "");
});
