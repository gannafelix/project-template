// Tests core/scripts/check-docs-updated.mjs and the docs/16 reader (core/scripts/lib/preferences.mjs).
// Run: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, REQUEST_LOG, SKIP_MARKER } from "../core/scripts/check-docs-updated.mjs";
import { ownerRules } from "../core/scripts/lib/preferences.mjs";

const noReadme = () => false;
const ORDERS = "apps/web/features/orders";

test("code changed but docs/10 did not: blocked", () => {
  const { errors } = analyze({ files: ["src/a.ts"], hasReadme: noReadme });

  assert.equal(errors.length, 1);
  assert.match(errors[0], /docs\/10-requirements-log\.md did not/);
});

test("code changed together with docs/10: passes", () => {
  assert.deepEqual(analyze({ files: ["src/a.ts", REQUEST_LOG], hasReadme: noReadme }).errors, []);
});

test("only docs or lockfiles changed: docs/10 not needed", () => {
  const files = ["README.md", "docs/06-coding-standards.md", "pnpm-lock.yaml", ".github/dependabot.yml"];

  assert.deepEqual(analyze({ files, hasReadme: noReadme }).errors, []);
});

test("Dependabot branch, team mode, or the skip marker in the PR body: not blocked", () => {
  const files = ["src/a.ts"];

  assert.deepEqual(analyze({ files, headRef: "dependabot/npm_and_yarn/x", hasReadme: noReadme }).errors, []);
  assert.deepEqual(analyze({ files, team: true, hasReadme: noReadme }).errors, []);
  assert.deepEqual(analyze({ files, body: `${SKIP_MARKER}: rename a variable`, hasReadme: noReadme }).errors, []);
});

test("feature code changed but its README did not: warns about that README", () => {
  const { warnings } = analyze({
    files: [`${ORDERS}/actions.ts`, REQUEST_LOG],
    hasReadme: (feature) => feature === ORDERS,
  });

  assert.deepEqual(
    warnings.map((warning) => warning.file),
    [`${ORDERS}/README.md`],
  );
});

test("README changed too, or the feature has no README: no warning", () => {
  const withReadme = analyze({
    files: [`${ORDERS}/actions.ts`, `${ORDERS}/README.md`, REQUEST_LOG],
    hasReadme: () => true,
  });
  const noFile = analyze({ files: [`${ORDERS}/actions.ts`, REQUEST_LOG], hasReadme: noReadme });

  assert.deepEqual(withReadme.warnings, []);
  assert.deepEqual(noFile.warnings, []);
});

test("docs/16: rule lines by group, without How to use and example lines", () => {
  const text = "# Preferences\r\n## How to use\r\n- Read this.\r\n## UI\r\n- <example: minimal>\r\n- Follow WinUI.\r\n";

  assert.deepEqual(ownerRules(text), ["[UI] Follow WinUI."]);
});

test("docs/16 of a project from the Vietnamese template: skips Cách dùng and example lines", () => {
  const text = [
    "# Sở thích",
    "## Cách dùng",
    "- Đọc file này trước khi làm.",
    "## Giao diện",
    "- <ví dụ: tối giản>",
    "- App Windows theo phong cách WinUI.",
    "## Cách làm việc với chủ dự án",
    "- Việc tiếp theo đã rõ thì tự làm, không hỏi.",
  ].join("\n");

  assert.deepEqual(ownerRules(text), [
    "[Giao diện] App Windows theo phong cách WinUI.",
    "[Cách làm việc với chủ dự án] Việc tiếp theo đã rõ thì tự làm, không hỏi.",
  ]);
});
