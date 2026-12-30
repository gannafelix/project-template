// Looks up known issues (docs/09): one file per issue, so you find the right one before reading instead of loading all.
//   node scripts/known-issues.mjs                          index: code, symptom, file
//   node scripts/known-issues.mjs <error message, keywords> best match first; prints the content when few match
//   node scripts/known-issues.mjs W9                       that exact code (may exist in both core and stack)
// The index is printed on demand, not stored: a shared index file is where two branches adding issues would conflict.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/stack.mjs";

/** The two books number their codes independently (both have a W3), so each has its own folder. `page`: its rules. */
export const BOOKS = [
  { page: "docs/09-known-issues.md", dir: "docs/known-issues" },
  { page: "docs/stack/known-issues.md", dir: "docs/stack/known-issues" },
];
/** Field labels per language: projects may keep their issues in Vietnamese (the template used to be). */
const LABELS = {
  en: ["Cause", "Fix", "Prevention"],
  vi: ["Nguyên nhân", "Cách sửa", "Phòng tránh"],
};
// The file name is the code alone: it survives rewording or translating the symptom, and two branches taking the same
// code conflict in git right away.
const FILE_NAME = /^([A-Z]+\d+)\.md$/;
const HEADING = /^# ([A-Z]+\d+): (.+)$/m;
const TABLE_ROW = /^\|\s*([A-Z]+\d+)\s*\|/;
const TABLE_SEPARATOR = /^\|[\s:|-]+$/;
const SYMPTOM_HEADER = /\|\s*(Symptom|Triệu chứng)\s*\|/;
const MAX_RESULTS = 5;
const MAX_FULL_RESULTS = 2;
const MIN_WORD_LENGTH = 3;

/**
 * Splits the old format (one table row per issue) into issues and the remaining text. Only removes tables that have
 * issue rows or a "Symptom" column; other tables stay.
 * @returns {{ entries: { id: string, content: string }[], rest: string }}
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
    if (!table.some((line) => TABLE_ROW.test(line)) && !SYMPTOM_HEADER.test(table[0])) {
      rest.push(...table);
      continue;
    }
    const labels = table[0].includes("Symptom") ? LABELS.en : LABELS.vi;
    for (const [at, line] of table.entries()) {
      const entry = parseRow(line, labels);
      if (entry) entries.push(entry);
      // A row that cannot be read as an issue stays in the page instead of silently disappearing.
      else if (at > 0 && !TABLE_SEPARATOR.test(line)) rest.push(line);
    }
  }
  return { entries, rest: rest.join("\n") };
}

/** `| W9 | symptom | cause | fix | prevention |` → issue; `\|` inside a cell is a plain `|`. */
function parseRow(line, labels) {
  if (!TABLE_ROW.test(line)) return undefined;
  const cells = line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll("\\|", "|"));
  const [id, symptom, ...fields] = cells;
  if (!symptom || fields.length !== labels.length) return undefined;
  const body = labels.map((label, at) => `- **${label}:** ${fields[at]}`.trimEnd()).join("\n");
  return { id, content: `# ${id}: ${symptom}\n\n${body}\n` };
}

const read = (file) => (existsSync(file) ? readFileSync(file, "utf8").replaceAll("\r\n", "\n") : "");

/** Every issue in both books, in code order. A file with a malformed heading is still listed, so lookup never hides it. */
export function readEntries(root = ROOT) {
  return BOOKS.flatMap(({ dir }) => {
    const full = path.join(root, dir);
    if (!existsSync(full)) return [];
    const names = readdirSync(full).filter((name) => name.endsWith(".md"));
    names.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    return names.map((name) => {
      const text = read(path.join(full, name));
      const [, id, symptom] = HEADING.exec(text) ?? [];
      return { id: id ?? name.replace(/\.md$/, ""), symptom: symptom ?? name, name, file: `${dir}/${name}`, text };
    });
  });
}

/** Format errors in the books, for check-docs. */
export function bookErrors(root = ROOT) {
  const errors = [];
  for (const { name, file, text } of readEntries(root)) {
    const id = FILE_NAME.exec(name)?.[1];
    if (!id) {
      errors.push(`${file}: the file name must be the issue code, e.g. W9.md (code taken? use the next number)`);
      continue;
    }
    if (HEADING.exec(text)?.[1] !== id) errors.push(`${file}: the heading must be "# ${id}: <symptom>"`);
    const missingIn = (labels) => labels.filter((label) => !text.includes(`**${label}:**`));
    if (missingIn(LABELS.vi).length) {
      const missing = missingIn(LABELS.en);
      if (missing.length) errors.push(`${file}: missing ${missing.map((label) => `**${label}:**`).join(", ")}`);
    }
  }
  for (const { page, dir } of BOOKS) {
    for (const line of read(path.join(root, page)).split("\n")) {
      const id = TABLE_ROW.exec(line)?.[1];
      if (id) errors.push(`${page}: issue ${id} is still a table row, move it to ${dir}/${id}.md`);
    }
  }
  return errors;
}

/** Strips accents and case, so "trung cong" finds "Trùng cổng". */
const plain = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
const wordsOf = (text) => new Set(plain(text).match(/[a-z0-9_]+/g) ?? []);

/** Best match first. A word that is rare in the books (EADDRINUSE) weighs more than a common one ("error", "run"). */
export function search(entries, query) {
  const byId = entries.filter(({ id }) => id === query.trim().toUpperCase());
  if (byId.length) return byId;
  const texts = entries.map(({ text }) => wordsOf(text));
  const weights = new Map();
  for (const word of wordsOf(query)) {
    const count = texts.filter((text) => text.has(word)).length;
    if (count && word.length >= MIN_WORD_LENGTH) weights.set(word, Math.log(1 + entries.length / count));
  }
  const scored = entries.map((entry, at) => ({
    entry,
    score: [...weights].reduce((sum, [word, weight]) => sum + (texts[at].has(word) ? weight : 0), 0),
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
    console.log(query ? `No known issue matches "${query}". Index: node scripts/known-issues.mjs` : "No known issues.");
    return;
  }
  if (query && found.length <= MAX_FULL_RESULTS) {
    console.log(found.map(({ file, text }) => `${file}\n${text.trimEnd()}`).join("\n\n"));
    return;
  }
  console.log(found.map(({ id, symptom, file }) => `${id}: ${symptom}\n    ${file}`).join("\n"));
}

if (import.meta.main) main();
