// Test sổ lỗi mỗi lỗi một file (core/scripts/so-loi.mjs) và việc update.mjs tách sổ dạng bảng của dự án cũ.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { BOOKS, bookErrors, entryFileName, readEntries, search, splitTables } from "../core/scripts/so-loi.mjs";

const TEMPLATE_ROOT = path.resolve(import.meta.dirname, "..");
const CORE = path.join(TEMPLATE_ROOT, "core");
const HEADER = "| #   | Triệu chứng | Nguyên nhân | Cách sửa | Phòng tránh |\n| --- | --- | --- | --- | --- |";

function tempDir(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "so-loi-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function write(root, file, text) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
}

const entryText = (id, symptom = "x") =>
  `# ${id}: ${symptom}\n\n- **Nguyên nhân:** a\n- **Cách sửa:** b\n- **Phòng tránh:** [Ghi nhớ] c\n`;

test("splitTables: dòng bảng thành lỗi, `\\|` trong ô thành dấu |, chữ ngoài bảng giữ nguyên", () => {
  const { entries, rest } = splitTables(
    `# Sổ\n\n${HEADER}\n| W1  | lỗi \`a \\| b\`   | vì | sửa | [Ghi nhớ] |\n\nCuối\n`,
  );
  assert.deepEqual(entries, [
    {
      id: "W1",
      symptom: "lỗi `a | b`",
      content: "# W1: lỗi `a | b`\n\n- **Nguyên nhân:** vì\n- **Cách sửa:** sửa\n- **Phòng tránh:** [Ghi nhớ]\n",
    },
  ]);
  assert.equal(rest, "# Sổ\n\n\nCuối\n");
});

test("splitTables: bảng khác và dòng lỗi sai số cột không bị bỏ mất", () => {
  const other = "| Mã | Nhóm |\n| --- | --- |\n| W | Shell |";
  assert.equal(splitTables(other).rest, other);
  const { entries, rest } = splitTables(`${HEADER}\n| W1 | thiếu cột |`);
  assert.equal(entries.length, 0);
  assert.equal(rest, "| W1 | thiếu cột |");
});

test("entryFileName: bỏ dấu, cắt ở ranh giới từ, triệu chứng không có chữ vẫn ra tên hợp lệ", () => {
  assert.equal(entryFileName({ id: "W3", symptom: "Đổi cổng `5432` bị trùng" }), "W3-doi-cong-5432-bi-trung.md");
  assert.ok(entryFileName({ id: "W3", symptom: "một hai ba bốn ".repeat(20) }).length < 60);
  assert.equal(entryFileName({ id: "W3", symptom: "???" }), "W3-loi.md");
});

test("search: cả câu thông báo lỗi, từ khóa không dấu, và mã", () => {
  const entries = readEntries(CORE);
  assert.equal(search(entries, "Error: listen EADDRINUSE: address already in use :::3000")[0].id, "W9");
  assert.equal(search(entries, "tieng viet hong ma hoa")[0].id, "W1");
  assert.deepEqual(
    search(entries, "d5").map(({ id }) => id),
    ["D5"],
  );
  assert.deepEqual(search(entries, "khongcotrongso"), []);
  assert.deepEqual(search(entries, "???"), []);
});

test("bookErrors: báo tên sai dạng, tiêu đề lệch mã, thiếu mục, trùng mã, còn dòng bảng", (t) => {
  const root = tempDir(t);
  write(root, "docs/loi/W1-dung.md", entryText("W1"));
  write(root, "docs/stack/loi/W1-so-khac.md", entryText("W1")); // hai sổ đánh số riêng: không phải trùng
  assert.deepEqual(bookErrors(root), []);

  write(root, "docs/loi/W1-trung.md", entryText("W1"));
  write(root, "docs/loi/W2-lech.md", entryText("W3"));
  write(root, "docs/loi/W4-thieu.md", "# W4: x\n\n- **Nguyên nhân:** a\n");
  write(root, "docs/loi/ghi chu.md", "x");
  write(root, "docs/09-loi-thuong-gap.md", `${HEADER}\n| W5 | a | b | c | d |\n`);
  const errors = bookErrors(root).join("\n");
  assert.equal(bookErrors(root).length, 5);
  for (const expected of [
    /W1 đã dùng/,
    /tiêu đề phải là "# W2/,
    /thiếu mục.*Cách sửa.*Phòng tránh/,
    /ghi chu/,
    /W5 còn nằm/,
  ])
    assert.match(errors, expected);
});

test("sổ của lõi và mọi stack đúng dạng", (t) => {
  assert.deepEqual(bookErrors(CORE), []);
  for (const stack of readdirSync(path.join(TEMPLATE_ROOT, "stacks"))) {
    const docs = path.join(TEMPLATE_ROOT, "stacks", stack, "docs");
    if (!existsSync(docs)) continue;
    const root = tempDir(t);
    cpSync(docs, path.join(root, "docs", "stack"), { recursive: true });
    assert.deepEqual(bookErrors(root), [], stack);
    assert.ok(readEntries(root).length, `${stack} không có lỗi nào`);
  }
});

const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

const PAGE = BOOKS[0].page;
const row = (id, symptom, fix = "sửa") => `| ${id} | ${symptom} | vì | ${fix} | [Ghi nhớ] |`;

test("update: sổ dạng bảng của dự án cũ tách thành file, giữ lỗi tự thêm, đã sửa, đã xóa", (t) => {
  // Template có hai phiên bản: bản cũ sổ dạng bảng (4 lỗi), bản mới mỗi lỗi một file và dùng W5 cho một lỗi mới.
  const template = path.join(tempDir(t), "template");
  const skipped = new Set([".git", "node_modules", "target"]);
  cpSync(TEMPLATE_ROOT, template, { recursive: true, filter: (source) => !skipped.has(path.basename(source)) });
  const corePage = path.join("core", PAGE);
  const newPage = readFileSync(path.join(template, corePage), "utf8");
  const coreLoi = path.join(template, "core", "docs", "loi");
  rmSync(coreLoi, { recursive: true });
  const oldRows = [row("W1", "một"), row("W2", "hai"), row("W3", "ba"), row("W4", "bốn")];
  write(template, corePage, `# Sổ\n\n## 1. Shell\n\n${HEADER}\n${oldRows.join("\n")}\n\n---\n\n<!-- Thêm nhóm -->\n`);
  git(template, "init", "-q");
  git(template, "config", "core.autocrlf", "false");
  git(template, "add", "-A");
  git(template, "commit", "-qm", "cu");

  const project = path.join(tempDir(t), "du-an");
  mkdirSync(project);
  git(project, "init", "-q");
  git(project, "config", "core.autocrlf", "false");
  const node = (...args) => spawnSync(process.execPath, args, { cwd: project, encoding: "utf8" });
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
  // init trỏ core.hooksPath vào hook của stack (cargo fmt, có thể qua Docker): không liên quan tới ca này.
  git(project, "config", "core.hooksPath", ".git/hooks");
  // Dự án: sửa W2, xóa W4, tự thêm W5 và W6 (W6 trùng mã hai lần).
  const mine = readFileSync(path.join(project, PAGE), "utf8")
    .replace(oldRows[1], row("W2", "hai", "cách của dự án"))
    .replace(oldRows[3], [row("W5", "lỗi riêng"), row("W6", "sáu"), row("W6", "sáu")].join("\n"));
  writeFileSync(path.join(project, PAGE), mine);
  git(project, "add", "-A");
  git(project, "commit", "-qm", "du an");

  mkdirSync(coreLoi);
  writeFileSync(path.join(template, corePage), newPage);
  for (const [id, symptom, fix] of [
    ["W1", "một", "sửa mới"],
    ["W2", "hai"],
    ["W3", "ba"],
    ["W4", "bốn"],
    ["W5", "của template"],
  ]) {
    const [entry] = splitTables(row(id, symptom, fix)).entries;
    writeFileSync(path.join(coreLoi, `${id}-ten-moi.md`), entry.content);
  }
  git(template, "add", "-A");
  git(template, "commit", "-qm", "moi");

  const result = node(path.join(template, "update.mjs"), "--target", ".");
  assert.equal(result.status, 0, result.stderr);
  const loi = (name) => readFileSync(path.join(project, "docs", "loi", name), "utf8");
  assert.deepEqual(readdirSync(path.join(project, "docs", "loi")).sort(), [
    "W1-ten-moi.md",
    "W2-ten-moi.md",
    "W3-ten-moi.md",
    "W5-loi-rieng.md",
    "W5-ten-moi.md",
    "W6-sau-2.md",
    "W6-sau.md",
  ]);
  assert.match(loi("W1-ten-moi.md"), /sửa mới/, "lỗi dự án chưa đụng nhận bản mới");
  assert.match(loi("W2-ten-moi.md"), /cách của dự án/, "lỗi dự án đã sửa giữ nguyên");
  assert.equal(readFileSync(path.join(project, PAGE), "utf8"), newPage.replaceAll("{{TEN_DU_AN}}", "Thu"));
  assert.match(result.stdout, /dự án tự thêm: W5-loi-rieng\.md/);
  assert.match(result.stdout, /mã W5 đã dùng/, "trùng mã với template được báo ngay lúc update");

  // Chạy lại sau khi đã chuyển: không đổi gì nữa.
  git(project, "add", "-A");
  git(project, "commit", "-qm", "cap nhat");
  assert.equal(node(path.join(template, "update.mjs"), "--target", ".").status, 0);
  assert.equal(git(project, "status", "--porcelain"), "");
});
