// Tests core/scripts/check-no-icons.mjs. Run: node --test tools/*.test.mjs
// Icons in tests are written as codes (\u{...}) so the check does not block this file.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addedLines, findIcons } from "../core/scripts/check-no-icons.mjs";

const ROBOT = "\u{1F916}";

test("PR signature with a robot emoji: reports the right line", () => {
  const body = `## Summary\n\nDone.\n\n${ROBOT} Generated with [Claude Code](https://claude.com/claude-code)`;

  const found = findIcons(body);

  assert.equal(found.length, 1);
  assert.equal(found[0].line, 5);
  assert.deepEqual(found[0].icons, [ROBOT]);
});

test("check mark, ballot X, warning with an emoji selector, star, clock: all reported", () => {
  for (const icon of ["\u2713", "\u2717", "\u2705", "\u274C", "\u26A0\uFE0F", "\u2B50", "\u23F0", "\u{1F680}"]) {
    assert.equal(findIcons(`x ${icon} y`).length, 1, `U+${icon.codePointAt(0).toString(16)}`);
  }
});

test("plain text, Vietnamese, arrows, text symbols, box drawing, icon font glyphs as codes: not reported", () => {
  const text = [
    "Kiểm quyền → validate → đọc; truy vết code ↔ tài liệu",
    "© 2026 × 3 ≤ 4 — “trích dẫn” • mục",
    "┌─┐ │ └─┘",
    '<TextBlock Text="&#xE8BF;" FontFamily="Segoe Fluent Icons" />',
    'const glyph = "\\uE8BF";',
  ].join("\n");

  assert.deepEqual(findIcons(text), []);
});

test("diff: only added lines, with the line number in the new file", () => {
  const diff = [
    "diff --git a/docs/a.md b/docs/a.md",
    "--- a/docs/a.md",
    "+++ b/docs/a.md",
    "@@ -3,1 +3,2 @@",
    "-old \u2713",
    "+new",
    `+added ${ROBOT}`,
    "@@ -10,0 +11,1 @@",
    "+last",
  ].join("\n");

  assert.deepEqual(addedLines(diff), [
    { file: "docs/a.md", line: 3, text: "new" },
    { file: "docs/a.md", line: 4, text: `added ${ROBOT}` },
    { file: "docs/a.md", line: 11, text: "last" },
  ]);
});

test("diff: deleted files and dependency lockfiles do not count", () => {
  const diff = [
    "--- a/old.md",
    "+++ /dev/null",
    "@@ -1,1 +0,0 @@",
    `-${ROBOT}`,
    "--- a/package-lock.json",
    "+++ b/package-lock.json",
    "@@ -1,0 +1,1 @@",
    `+"name": "${ROBOT}"`,
  ].join("\n");

  assert.deepEqual(addedLines(diff), []);
});
