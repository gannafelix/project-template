// Cập nhật quy chuẩn cho dự án đã dựng từ template, giữ phần dự án đã tùy biến. Xem README.md.
//
//   node ../project-template/update.mjs --target <dự án>               từ phiên bản ghi trong .template.json
//   node ../project-template/update.mjs --target <dự án> --from <sha>  tự chỉ phiên bản gốc
//
// Cách làm: dựng template ở phiên bản cũ và phiên bản hiện tại vào hai thư mục tạm (bằng chính init.mjs của từng
// phiên bản), rồi gộp ba bên từng file vào dự án bằng `git merge-file`:
//   - dự án chưa sửa file đó        → nhận bản mới
//   - dự án đã sửa, template cũng đổi → gộp; đụng cùng chỗ thì để dấu xung đột <<<<<<< và báo ra
//   - template thêm file mới          → chép vào
// Dự án còn sổ lỗi dạng bảng (trước khi mỗi lỗi là một file) thì tách bảng thành file trước khi gộp: splitBooks.
// Không đụng: file của dự án có từ trước (ownFiles), README.md. Dự án phải sạch (đã commit) để xem diff sau khi chạy.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { BOOKS, entryFileName, splitTables } from "./core/scripts/so-loi.mjs";
import { appendMissingLines, InitError, TEMPLATE_META_FILE, walk } from "./init.mjs";

const TEMPLATE_ROOT = import.meta.dirname;
/** Không bao giờ gộp: README là của dự án; .template.json ghi lại sau cùng. */
const NEVER_MERGED = new Set(["README.md", TEMPLATE_META_FILE]);
/** Gộp bằng cách thêm dòng còn thiếu: dự án có sẵn thường có dòng riêng xen kẽ, gộp ba bên dễ xung đột vô ích. */
const LINE_MERGED = new Set([".gitignore", ".gitattributes"]);
const fail = (message) => {
  throw new InitError(message);
};

const git = (args, cwd = TEMPLATE_ROOT, env = process.env) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const toPosix = (file) => file.replaceAll("\\", "/");

function readMeta(project) {
  const file = path.join(project, TEMPLATE_META_FILE);
  if (!existsSync(file))
    fail(`${project} chưa có ${TEMPLATE_META_FILE}: tạo tay (stack, name, slug, ownFiles) rồi chạy với --from.`);
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Commit gốc: --from, hoặc commit trong .template.json, hoặc commit của template có cùng tree (repo "Use this template"). */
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
  return fail("Không tìm được phiên bản gốc trong lịch sử template. Truyền --from <sha> (commit gần ngày dựng dự án).");
}

/** Xuất template ở một commit ra thư mục, qua index tạm: không đụng index hay thư mục làm việc của template. */
function exportVersion({ commit, destination, work }) {
  const env = { ...process.env, GIT_INDEX_FILE: path.join(work, "index") };
  git(["read-tree", commit], TEMPLATE_ROOT, env);
  git(["checkout-index", "-a", `--prefix=${toPosix(destination)}/`], TEMPLATE_ROOT, env);
}

/** Dựng template vào `output` bằng init.mjs của chính phiên bản đó. package.json của dự án đi kèm để init gộp scripts. */
function render({ templateDir, meta, output, project }) {
  mkdirSync(output, { recursive: true });
  const packageJson = path.join(project, "package.json");
  if (existsSync(packageJson)) cpSync(packageJson, path.join(output, "package.json"));
  const initFile = path.join(templateDir, "init.mjs");
  const args = [initFile, meta.stack, "--name", meta.name, "--target", output];
  // Bản template cũ chưa có --slug thì truyền vào sẽ lỗi.
  const initSource = readFileSync(initFile, "utf8");
  if (meta.slug && initSource.includes("slug: {")) args.push("--slug", meta.slug);
  // Không có owner trong meta (dự án dựng trước khi có CODEOWNERS) thì init tự hỏi gh như lần dựng mới.
  if (meta.owner && initSource.includes("owner: {")) args.push("--owner", meta.owner);
  execFileSync(process.execPath, args, { cwd: output, stdio: "pipe" });
}

const read = (file) => (existsSync(file) ? readFileSync(file) : null);

/** Gộp một file; trả về loại kết quả để báo cáo. */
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
  // Template không đổi file này giữa hai phiên bản: phần khác là tùy biến của dự án, giữ nguyên.
  if (base?.equals(next)) return "same";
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
  // Không có bản gốc (file template mới mà dự án đã có sẵn) thì gộp với gốc rỗng: mọi khác biệt đều là xung đột.
  const baseFile = base ? path.join(baseOut, relative) : path.join(baseOut, ".empty");
  if (!base) writeFileSync(baseFile, "");
  const result = spawnSync("git", [
    "merge-file",
    "-L",
    "dự án",
    "-L",
    "template cũ",
    "-L",
    "template mới",
    target,
    baseFile,
    path.join(newOut, relative),
  ]);
  if (result.status === null || result.status < 0) fail(`git merge-file lỗi ở ${relative}`);
  return result.status === 0 ? "merged" : "conflict";
}

/** Tách một sổ lỗi dạng bảng ở `root` thành file; `nameOf` chọn tên file. Trả về tên file các lỗi, hoặc null nếu sổ không ở dạng bảng. */
function splitBook({ root, book, nameOf }) {
  const pageFile = path.join(root, book.page);
  const dir = path.join(root, book.dir);
  // Đã có thư mục là đã chuyển rồi: dòng bảng còn sót (nếu có) do check-docs báo, không đụng tới.
  if (!existsSync(pageFile) || existsSync(dir)) return null;
  const { entries, rest } = splitTables(readFileSync(pageFile, "utf8"));
  if (!entries.length) return null;
  mkdirSync(dir, { recursive: true });
  const names = new Set();
  for (const entry of entries) {
    let name = nameOf(entry);
    // Dự án lỡ đánh trùng mã: mỗi lỗi vẫn một file, check-docs sẽ báo trùng để đánh lại số.
    if (names.has(name)) name = entryFileName(entry);
    for (let copy = 2; names.has(name); copy++) name = entryFileName(entry).replace(/\.md$/, `-${copy}.md`);
    names.add(name);
    writeFileSync(path.join(dir, name), entry.content);
  }
  writeFileSync(pageFile, rest);
  return names;
}

/**
 * Tách bảng ở cả bản gốc lẫn dự án, cùng tên file với bản mới, để từng lỗi được gộp ba bên như file thường: lỗi dự án
 * tự thêm hay đã sửa giữ nguyên.
 */
function splitBooks({ project, baseOut, newOut, ownFiles }) {
  for (const book of BOOKS) {
    const newDir = path.join(newOut, book.dir);
    if (ownFiles.has(book.page) || !existsSync(newDir)) continue;
    const newNames = new Map(readdirSync(newDir).map((name) => [name.split("-")[0], name]));
    const base = splitBook({ root: baseOut, book, nameOf: (entry) => newNames.get(entry.id) ?? entryFileName(entry) });
    if (!base) continue;
    const baseNames = new Map([...base].map((name) => [name.split("-")[0], name]));
    // Mã chỉ dự án có thì đặt tên theo triệu chứng: bản mới có thể đã dùng mã đó cho một lỗi khác.
    const mine = splitBook({ root: project, book, nameOf: (entry) => baseNames.get(entry.id) ?? entryFileName(entry) });
    if (!mine) continue;
    const own = [...mine].filter((name) => !base.has(name));
    console.log(
      `Tách ${book.page} thành ${mine.size} file trong ${book.dir}/ (dự án tự thêm: ${own.join(", ") || "không có"})`,
    );
  }
}

/** Lỗi trong sổ mà dự án đã xóa (bản gốc có, dự án không): không thêm lại ở mỗi lần cập nhật. */
const isDeletedEntry = ({ relative, project, baseOut }) =>
  BOOKS.some(({ dir }) => relative.startsWith(`${dir}/`)) &&
  existsSync(path.join(baseOut, relative)) &&
  !existsSync(path.join(project, relative));

function update({ target, from }) {
  const project = path.resolve(target);
  if (git(["status", "--porcelain"], project))
    fail("Dự án còn thay đổi chưa commit. Commit trước để xem diff sau khi cập nhật.");
  const meta = readMeta(project);
  const baseCommit = resolveBase({ from, meta });
  const newCommit = git(["rev-parse", "HEAD"]);
  if (git(["status", "--porcelain"]))
    console.log("! Template có thay đổi chưa commit: dùng bản trong thư mục làm việc.");

  const work = mkdtempSync(path.join(os.tmpdir(), "template-update-"));
  try {
    const baseTemplate = path.join(work, "base-template");
    exportVersion({ commit: baseCommit, destination: baseTemplate, work });
    const baseOut = path.join(work, "base");
    const newOut = path.join(work, "new");
    render({ templateDir: baseTemplate, meta, output: baseOut, project });
    render({ templateDir: TEMPLATE_ROOT, meta, output: newOut, project });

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
    // Giữ thứ tự khóa như init ghi, để diff chỉ thấy đúng giá trị đổi.
    const ordered = { version: newMeta.version, tree: newMeta.tree, ...newMeta };
    writeFileSync(path.join(project, TEMPLATE_META_FILE), `${JSON.stringify(ordered, null, 2)}\n`);
    printReport({ report, baseCommit, newCommit });
    printProjectChecks(project);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** Kiểm tra lõi chạy trong CI của dự án (tests.yml). Bản mới có thể thêm luật mà code cũ chưa đạt: báo ngay ở đây
 *  để sửa trong cùng lần cập nhật, thay vì bất ngờ thấy CI đỏ ở PR tính năng kế tiếp. */
const PROJECT_CHECKS = ["scripts/check-docs.mjs", "scripts/check-boundaries.mjs"];
const CHECK_TIMEOUT_MS = 60_000;

function printProjectChecks(project) {
  const results = PROJECT_CHECKS.filter((script) => existsSync(path.join(project, script))).map((script) => {
    const result = spawnSync(process.execPath, [script], { cwd: project, encoding: "utf8", timeout: CHECK_TIMEOUT_MS });
    // Không chạy được (quá giờ, lỗi spawn) thì nói rõ, để không lẫn với lỗi luật.
    const output = result.error
      ? `Không chạy được: ${result.error.message}`
      : `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
    return { script, ok: result.status === 0, output };
  });
  if (!results.length) return;
  console.log("\nKiểm tra của dự án với luật mới (CI chạy các kiểm tra này trên mọi PR):");
  for (const { script, ok, output } of results)
    console.log(`  ${ok ? "✓" : "✗"} ${script}\n    ${output.replaceAll("\n", "\n    ")}`);
  if (results.some(({ ok }) => !ok))
    console.log(
      "  Sửa các lỗi trên trong cùng lần cập nhật (thường là thêm README.md và dòng bản đồ cho thư mục tính năng).",
    );
}

function printReport({ report, baseCommit, newCommit }) {
  const labels = {
    added: "Thêm mới",
    updated: "Nhận bản mới (dự án chưa sửa)",
    merged: "Gộp ba bên, không xung đột",
    conflict: "XUNG ĐỘT: sửa tay chỗ <<<<<<< … >>>>>>>",
    removed: "Template đã bỏ (xem có nên xóa ở dự án)",
  };
  console.log(`Cập nhật template ${baseCommit.slice(0, 7)} → ${newCommit.slice(0, 7)}`);
  for (const [kind, label] of Object.entries(labels)) {
    if (report[kind].length) console.log(`\n${label} (${report[kind].length}):\n  ${report[kind].join("\n  ")}`);
  }
  console.log("\nTiếp theo: git diff → sửa xung đột → format → commands.check → commit.");
}

const { values } = parseArgs({ options: { target: { type: "string" }, from: { type: "string" } } });
try {
  if (!values.target) fail("Thiếu --target <thư mục dự án>.");
  update({ target: values.target, from: values.from });
} catch (error) {
  if (!(error instanceof InitError)) throw error;
  console.error(`✗ ${error.message}`);
  process.exit(1);
}
