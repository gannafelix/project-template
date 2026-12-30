// Docs go with the code (AGENTS.md "How to work" and "Definition of done"):
//   node scripts/check-docs-updated.mjs [base]     default origin/staging; CI passes the PR's target branch
// Error (blocks the PR): code changed but docs/10-requirements-log.md did not (one row per request, status updated).
//   Skipped for: Dependabot branches (HEAD_REF variable), team mode (stack.json → team: requests are issues).
//   Trivial work that needs no row (docs/10 rule 4): put "[no docs/10 entry]" with a reason in the PR body (PR_BODY).
// Warning (does not block): code changed in a feature that has a README.md, but the README did not; is it still right?
// Why: agents focused on code often forget both, and the project owner only notices when reading outdated docs.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { featureOf, readStack, ROOT } from "./lib/stack.mjs";

const DEFAULT_BASE = "origin/staging";
export const REQUEST_LOG = "docs/10-requirements-log.md";
export const SKIP_MARKER = "[no docs/10 entry]";
// Not code: docs, dependency lockfiles, Dependabot config.
const NOT_CODE =
  /(?:\.md$|^docs\/|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|packages\.lock\.json)$|^\.github\/dependabot\.yml$)/;

/**
 * @param {{ files: string[], team?: boolean, body?: string, headRef?: string, hasReadme: (feature: string) => boolean }} input
 * @returns {{ errors: string[], warnings: { file: string, message: string }[] }}
 */
export function analyze({ files, team = false, body = "", headRef = "", hasReadme }) {
  const changed = new Set(files);
  const code = files.filter((file) => !NOT_CODE.test(file));
  const errors = [];
  const skipLog = team || headRef.startsWith("dependabot/") || body.includes(SKIP_MARKER);
  if (code.length && !changed.has(REQUEST_LOG) && !skipLog) {
    errors.push(
      `${code.length} code files changed but ${REQUEST_LOG} did not: add or update this request's REQ row` +
        ` (trivial work that needs no row: put "${SKIP_MARKER}" with a reason in the PR body)`,
    );
  }
  const warnings = [];
  const features = new Set(code.map(featureOf).filter(Boolean));
  for (const feature of features) {
    const readme = `${feature}/README.md`;
    if (hasReadme(feature) && !changed.has(readme)) {
      warnings.push({
        file: readme,
        message: "feature code changed but its README did not: is the README still right?",
      });
    }
  }
  return { errors, warnings };
}

function changedFiles(base) {
  return execFileSync("git", ["diff", "--name-only", "--diff-filter=ACMRD", `${base}...HEAD`], {
    cwd: ROOT,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
}

function main() {
  const base = process.argv[2] ?? DEFAULT_BASE;
  const annotate = process.env.GITHUB_ACTIONS === "true";
  const result = analyze({
    files: changedFiles(base),
    team: Boolean(readStack()?.team),
    // Drop the PR template's HTML comments: instructions there may mention the marker, which must not count.
    body: (process.env.PR_BODY ?? "").replace(/<!--[\s\S]*?-->/g, ""),
    headRef: process.env.HEAD_REF ?? "",
    hasReadme: (feature) => existsSync(path.join(ROOT, feature, "README.md")),
  });
  for (const { file, message } of result.warnings) {
    console.log(annotate ? `::warning file=${file}::${message}` : `! ${file}: ${message}`);
  }
  if (!result.errors.length) {
    console.log("Docs go with the code: docs/10 is updated (or not needed).");
    return;
  }
  for (const error of result.errors) console.error(annotate ? `::error::${error}` : error);
  process.exitCode = 1;
}

// Runs when called directly; tests only import the functions.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
