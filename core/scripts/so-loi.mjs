// Tra sổ lỗi thường gặp (docs/09): mỗi lỗi một file, tìm đúng lỗi rồi mới đọc, không phải nạp cả sổ.
//   node scripts/so-loi.mjs                         mục lục: mã, triệu chứng, file
//   node scripts/so-loi.mjs <thông báo lỗi, từ khóa> lỗi khớp nhất trước; ít kết quả thì in luôn nội dung
//   node scripts/so-loi.mjs W9                      đúng mã đó (có thể có ở cả lõi lẫn stack)
// Mục lục in ra khi cần chứ không lưu thành file: file mục lục chung là chỗ hai nhánh cùng thêm lỗi sẽ xung đột.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/stack.mjs";

/** Hai sổ đánh mã độc lập (cả hai đều có W3), nên mỗi sổ một thư mục. `page`: trang quy tắc của sổ. */
export const BOOKS = [
  { page: "docs/09-loi-thuong-gap.md", dir: "docs/loi" },
  { page: "docs/stack/loi-thuong-gap.md", dir: "docs/stack/loi" },
];
const REQUIRED_FIELDS = ["Nguyên nhân", "Cách sửa", "Phòng tránh"];
const FILE_NAME = /^([A-Z]+\d+)-[a-z0-9-]+\.md$/;
const HEADING = /^# ([A-Z]+\d+): (.+)$/m;
const TABLE_ROW = /^\|\s*([A-Z]+\d+)\s*\|/;
const MAX_SLUG_LENGTH = 50;
const MAX_RESULTS = 5;
const MAX_FULL_RESULTS = 2;
const MIN_WORD_LENGTH = 3;

/** Bỏ dấu tiếng Việt, chữ thường: "Trùng cổng" → "trung cong". */
const plain = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();

/** Tên file của một lỗi: mã + triệu chứng rút gọn, cắt ở ranh giới từ. */
export function entryFileName({ id, symptom }) {
  let slug = "";
  for (const word of plain(symptom).match(/[a-z0-9]+/g) ?? []) {
    if (slug && slug.length + word.length + 1 > MAX_SLUG_LENGTH) break;
    slug += `${slug ? "-" : ""}${word.slice(0, MAX_SLUG_LENGTH)}`;
  }
  return `${id}-${slug || "loi"}.md`;
}

/**
 * Tách dạng sổ cũ (mỗi lỗi một dòng bảng) thành từng lỗi, và phần chữ còn lại khi bỏ các bảng đó. Chỉ bỏ bảng có dòng
 * lỗi hoặc bảng trống có cột "Triệu chứng"; bảng khác giữ nguyên.
 * @returns {{ entries: { id: string, symptom: string, content: string }[], rest: string }}
 */
export function splitTables(text) {
  const entries = [];
  const rest = [];
  const lines = text.replaceAll("\r\n", "\n").split("\n");
  for (let index = 0; index < lines.length;) {
    if (!lines[index].startsWith("|")) {
      rest.push(lines[index++]);
      continue;
    }
    const table = [];
    while (lines[index]?.startsWith("|")) table.push(lines[index++]);
    if (!table.some((line) => TABLE_ROW.test(line)) && !table[0].includes("Triệu chứng")) {
      rest.push(...table);
      continue;
    }
    // Dòng của bảng lỗi mà không đọc được thành lỗi thì giữ lại trong trang, không lặng lẽ bỏ.
    const isHeader = (line, at) => at === 0 || /^\|[\s:|-]+\|?$/.test(line);
    for (const [at, line] of table.entries()) {
      const entry = parseRow(line);
      if (entry) entries.push(entry);
      else if (!isHeader(line, at)) rest.push(line);
    }
  }
  return { entries, rest: rest.join("\n") };
}

/** `| W9 | triệu chứng | nguyên nhân | cách sửa | phòng tránh |` → lỗi; `\|` trong ô là dấu `|` thường. */
function parseRow(line) {
  if (!TABLE_ROW.test(line)) return undefined;
  const cells = line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll("\\|", "|"));
  const [id, symptom, ...fields] = cells;
  if (!symptom || fields.length !== REQUIRED_FIELDS.length) return undefined;
  const body = REQUIRED_FIELDS.map((label, at) => `- **${label}:** ${fields[at]}`.trimEnd()).join("\n");
  return { id, symptom, content: `# ${id}: ${symptom}\n\n${body}\n` };
}

const read = (file) => (existsSync(file) ? readFileSync(file, "utf8").replaceAll("\r\n", "\n") : "");

function entryFiles(root) {
  return BOOKS.flatMap(({ dir }) => {
    const full = path.join(root, dir);
    if (!existsSync(full)) return [];
    const names = readdirSync(full).filter((name) => name.endsWith(".md"));
    names.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    return names.map((name) => ({ dir, name, file: `${dir}/${name}`, text: read(path.join(full, name)) }));
  });
}

/** Mọi lỗi trong sổ, theo thứ tự mã. File sai dạng tiêu đề vẫn có mặt (lấy mã từ tên file) để không bị giấu khi tra. */
export function readEntries(root = ROOT) {
  return entryFiles(root).map(({ name, file, text }) => {
    const [, id, symptom] = HEADING.exec(text) ?? [];
    return { id: id ?? name.split("-")[0], symptom: symptom ?? name, file, text };
  });
}

/** Lỗi dạng của sổ, cho check-docs. */
export function bookErrors(root = ROOT) {
  const errors = [];
  const seen = new Map();
  for (const { dir, name, file, text } of entryFiles(root)) {
    const id = FILE_NAME.exec(name)?.[1];
    if (!id) {
      errors.push(`${file}: tên file phải là <MÃ>-<ten-ngan>.md, ví dụ W9-trung-cong.md`);
      continue;
    }
    if (HEADING.exec(text)?.[1] !== id) errors.push(`${file}: tiêu đề phải là "# ${id}: <triệu chứng>"`);
    const missing = REQUIRED_FIELDS.filter((label) => !text.includes(`**${label}:**`));
    if (missing.length) errors.push(`${file}: thiếu mục ${missing.map((label) => `**${label}:**`).join(", ")}`);
    const key = `${dir}/${id}`;
    if (seen.has(key)) errors.push(`${file}: mã ${id} đã dùng ở ${seen.get(key)}, đổi sang số kế tiếp`);
    else seen.set(key, file);
  }
  for (const { page, dir } of BOOKS) {
    const rows = read(path.join(root, page))
      .split("\n")
      .filter((line) => TABLE_ROW.test(line));
    for (const row of rows)
      errors.push(`${page}: lỗi ${TABLE_ROW.exec(row)[1]} còn nằm trong bảng, chuyển thành một file trong ${dir}/`);
  }
  return errors;
}

/** Lỗi khớp nhất trước. Từ hiếm trong sổ (EADDRINUSE) nặng hơn từ gặp khắp nơi ("lỗi", "chạy"). */
export function search(entries, query) {
  const byId = entries.filter(({ id }) => id === query.trim().toUpperCase());
  if (byId.length) return byId;
  const words = [...new Set(plain(query).match(/[a-z0-9_]+/g) ?? [])].filter((word) => word.length >= MIN_WORD_LENGTH);
  const texts = entries.map(({ text }) => new Set(plain(text).match(/[a-z0-9_]+/g) ?? []));
  const weights = words.map((word) => {
    const count = texts.filter((text) => text.has(word)).length;
    return count ? Math.log(1 + entries.length / count) : 0;
  });
  const scored = entries.map((entry, at) => ({
    entry,
    score: words.reduce((sum, word, index) => sum + (texts[at].has(word) ? weights[index] : 0), 0),
  }));
  const best = Math.max(0, ...scored.map(({ score }) => score));
  return scored
    .filter(({ score }) => score > 0 && score >= best / 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RESULTS)
    .map(({ entry }) => entry);
}

function main() {
  const query = process.argv.slice(2).join(" ").trim();
  const entries = readEntries();
  const found = query ? search(entries, query) : entries;
  if (!found.length) {
    console.log(query ? `Không có lỗi nào khớp "${query}". Mục lục: node scripts/so-loi.mjs` : "Sổ lỗi đang trống.");
    return;
  }
  if (query && found.length <= MAX_FULL_RESULTS) {
    console.log(found.map(({ file, text }) => `${file}\n${text.trimEnd()}`).join("\n\n"));
    return;
  }
  console.log(found.map(({ id, symptom, file }) => `${id}: ${symptom}\n    ${file}`).join("\n"));
}

if (import.meta.main) main();
