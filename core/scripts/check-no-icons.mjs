// Blocks icons and emoji in code, docs, commits and PR bodies (docs/06 section 7).
//   node scripts/check-no-icons.mjs [base]     default origin/staging; CI passes the PR's target branch
// Scans: lines added against the base, the branch's commit messages, the PR body (PR_BODY variable).
// Why: agents forget a rule that only lives in docs when writing fast (AI tools' default signature has an emoji); a
// machine check does not. Only added lines are scanned, so old lines never block an unrelated PR.
// Not blocked: arrows (→ ↔), text symbols (© ×), box drawing, icon font glyphs written as codes (`&#xE8BF;`, `\uE8BF`).
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
// Emoji and pictographs: emoji blocks (flags, faces, objects), misc symbols and dingbats (check mark U+2713, ballot X
// U+2717, U+2705, U+274C, warning U+26A0, star U+2605), emoji arrows and shapes (U+2B06, U+2B50), clocks and media
// buttons (U+231A, U+23F0), the emoji variation selector (U+FE0F), keycaps (U+20E3). Written as codes so this file does
// not block itself. The last two are combining characters: kept outside the class (ESLint no-misleading-character-class).
const ICONS =
  /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{231A}\u{231B}\u{23E9}-\u{23FA}]|\u{FE0F}|\u{20E3}/gu;
// Generated files: not written by a person.
const IGNORED_FILE = /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|packages\.lock\.json)$/;

/** Each line with icons: line number (from 1), the icons found and the surrounding text. */
export function findIcons(text) {
  return text
    .split("\n")
    .map((line, index) => ({ line: index + 1, icons: line.match(ICONS) ?? [], text: line.trim() }))
    .filter((found) => found.icons.length);
}

/** Added lines per file, with the line number in the new file (to annotate the right place on the PR). */
export function addedLines(diff) {
  const added = [];
  let file;
  let lineNumber = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) {
      file = line.startsWith("+++ b/") ? line.slice(6) : undefined;
    } else if (line.startsWith("@@")) {
      lineNumber = Number(/\+(\d+)/.exec(line)?.[1] ?? 0);
    } else if (file && line.startsWith("+")) {
      added.push({ file, line: lineNumber, text: line.slice(1) });
      lineNumber++;
    } else if (file && !line.startsWith("-") && !line.startsWith("\\")) {
      lineNumber++;
    }
  }
  return added.filter(({ file }) => !IGNORED_FILE.test(file));
}

function git(args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

const show = (icons) => icons.map((icon) => `U+${icon.codePointAt(0).toString(16).toUpperCase()}`).join(" ");

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const annotate = process.env.GITHUB_ACTIONS === "true";
  const errors = [];

  for (const { file, line, text } of addedLines(git(["diff", "--unified=0", "--no-color", `${base}...HEAD`]))) {
    const icons = text.match(ICONS);
    if (!icons) continue;
    const message = `icon ${show(icons)}: ${text.trim().slice(0, 120)}`;
    errors.push(annotate ? `::error file=${file},line=${line}::${message}` : `${file}:${line}: ${message}`);
  }
  for (const commit of git(["log", "--format=%H", `${base}..HEAD`])
    .split("\n")
    .filter(Boolean)) {
    for (const found of findIcons(git(["log", "-1", "--format=%B", commit]))) {
      errors.push(`commit ${commit.slice(0, 7)}: icon ${show(found.icons)}: ${found.text.slice(0, 120)}`);
    }
  }
  for (const found of findIcons(process.env.PR_BODY ?? "")) {
    errors.push(`PR body, line ${found.line}: icon ${show(found.icons)}: ${found.text.slice(0, 120)}`);
  }

  if (!errors.length) {
    console.log("No icons or emoji in added lines, commits or the PR body.");
    return;
  }
  console.error(errors.join("\n"));
  console.error(
    `${errors.length} places with icons or emoji (docs/06 section 7). Use words ("Wrong:"/"Right:") and drop emoji from signatures.`,
  );
  process.exitCode = 1;
}

// Runs when called directly; tests only import the functions.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
