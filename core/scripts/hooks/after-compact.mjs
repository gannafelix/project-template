// SessionStart hook (session start, after /clear, after the conversation is compacted):
// - Every time: the project owner's rules in docs/16. Claude Code loads CLAUDE.md and AGENTS.md by itself, so they are
//   not repeated, but it does not load docs/16, and rules that live only there get forgotten (scripts/lib/preferences.mjs).
// - After compaction: also the *state of the current work* (branch, requests in progress, files being edited, recent
//   commits), which compaction tends to lose.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { issueFromBranch, requestId } from "../git-flow.mjs";
import { readOwnerRules } from "../lib/preferences.mjs";
import { readStack, ROOT } from "../lib/stack.mjs";

const MAX_FILES = 40;
const RECENT_COMMITS = 5;
const REQUEST_LOG = path.join(ROOT, "docs", "10-requirements-log.md");

function git(args) {
  return (spawnSync("git", args, { cwd: ROOT, encoding: "utf8" }).stdout || "").trim();
}

function list(lines, limit, empty) {
  if (!lines.length) return empty;
  const extra = lines.length > limit ? `\n… and ${lines.length - limit} more lines` : "";
  return lines.slice(0, limit).join("\n") + extra;
}

/** Request rows in progress in docs/10. */
function openRequests() {
  if (!existsSync(REQUEST_LOG)) return [];
  return readFileSync(REQUEST_LOG, "utf8")
    .split("\n")
    .filter((line) => /^\|\s*REQ-\d+/.test(line) && /\|\s*in progress\s*\|\s*$/.test(line));
}

/** Team mode (docs/17): the request in progress is the issue in the branch name, not in docs/10. */
function currentRequests(branch) {
  if (!readStack()?.team) return list(openRequests(), 10, "(no rows with status in progress)");
  const issue = issueFromBranch(branch);
  return issue
    ? `Issue #${issue} (${requestId(issue)}): reread it with gh issue view ${issue}`
    : "(branch not linked to an issue; see: gh issue list --assignee @me)";
}

const branch = git(["branch", "--show-current"]);
const changed = git(["status", "--short"]).split("\n").filter(Boolean);
const commits = git(["log", `-${RECENT_COMMITS}`, "--format=%h %s"])
  .split("\n")
  .filter(Boolean);

/** Source of the SessionStart event (startup, clear, compact, resume), sent by Claude Code as JSON on stdin. */
function source() {
  try {
    return JSON.parse(readFileSync(0, "utf8")).source;
  } catch {
    return undefined;
  }
}

const rules = readOwnerRules();
const ownerRules = rules.length
  ? [
      "Project owner's rules (docs/16). They apply to everything in this session, including commits, PRs and replies:",
      ...rules.map((rule) => `- ${rule}`),
    ]
  : [];

const state = [
  "The conversation was just compacted. Current state (reread files before editing, do not rely on memory):",
  "",
  `Branch: ${branch || "(detached HEAD)"}`,
  "",
  "Requests in progress:",
  currentRequests(branch),
  "",
  "Changed files (git status):",
  list(changed, MAX_FILES, "(no uncommitted changes)"),
  "",
  "Recent commits:",
  list(commits, RECENT_COMMITS, "(no commits yet)"),
];

const context = [...(source() === "compact" ? [...state, ""] : []), ...ownerRules].join("\n");
if (!context) process.exit(0);

process.stdout.write(
  JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }),
);
