// Tests the file-merging functions of init.mjs. Run: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { appendMissingLines } from "../init.mjs";

/** Mimics gitignore for root files: the last matching line wins (`!` un-ignores); `*` matches anything but `/`. */
function isIgnored(gitignore, file) {
  let ignored = false;
  for (const raw of gitignore.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const negated = line.startsWith("!");
    const pattern = (negated ? line.slice(1) : line).replace(/^\//, "");
    const regex = new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]*")}$`);
    if (regex.test(file)) ignored = !negated;
  }
  return ignored;
}

const CORE = "# Never commit any variant of the env file, except the sample.\n.env*\n!.env.example\n*.log\n";

test("project has !.env.example but not .env*: .env.example can still be committed", () => {
  const merged = appendMissingLines("bin/\n!.env.example\n", CORE);

  assert.equal(isIgnored(merged, ".env"), true);
  assert.equal(isIgnored(merged, ".env.local"), true);
  assert.equal(isIgnored(merged, ".env.example"), false);
});

test("project has no env lines: appends them all in the core's order", () => {
  const merged = appendMissingLines("bin/\n", CORE);

  assert.equal(isIgnored(merged, ".env"), true);
  assert.equal(isIgnored(merged, ".env.example"), false);
  assert.equal(isIgnored(merged, "app.log"), true);
});

test("project already has every line: no change", () => {
  const existing = "bin/\n.env*\n!.env.example\n*.log\n";

  assert.equal(appendMissingLines(existing, CORE), existing);
});

test("the core's ! line is not appended again when nothing before it was appended", () => {
  const merged = appendMissingLines(".env*\n!.env.example\n", CORE);

  assert.equal(merged.match(/!\.env\.example/g).length, 1);
  assert.equal(isIgnored(merged, "app.log"), true);
});

test("/node_modules and node_modules/ count as the same", () => {
  assert.equal(appendMissingLines("/node_modules\n", "node_modules/\n"), "/node_modules\n");
});
