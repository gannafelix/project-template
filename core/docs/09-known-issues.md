# Known issues: {{PROJECT_NAME}}

> Every error encountered is recorded so it **does not happen again**. People and AI agents must look an error up before fixing it.

## Look up an issue

One file per issue: general issues in [known-issues/](./known-issues/), stack issues in `docs/stack/known-issues/`. Find the
right one before reading; do not read them all:

```bash
node scripts/known-issues.mjs EADDRINUSE   # keywords or the whole error message
node scripts/known-issues.mjs W9           # by code
node scripts/known-issues.mjs              # index: every code, symptom, file
```

Code and docs cite issues as `docs/09 W9` (general) or `docs/stack/known-issues.md W9` (stack). The two books number their
codes independently, so the same code may exist in both.

## Record an issue

**When you hit a new error** (cost over 10 minutes, or may recur):

1. Look it up first. If it is not there, add `docs/known-issues/<CODE>.md`, using the next number of its group (table at the end):

   ```markdown
   # W9: <symptom, with the exact error message so the next lookup finds it>

   - **Cause:** …
   - **Fix:** …
   - **Prevention:** [Remember] …
   ```

2. Prefer **automated** prevention, in this order: lint rule → test → hook or script → only then a written note.
3. If it is a general rule, also update `docs/06` or the stack's standards doc.
4. Technology-specific errors (framework, database, library) go in `docs/stack/known-issues/`, same format. For a new group, add its letter to the group table.
5. `node scripts/check-docs.mjs` (runs in CI) blocks malformed files. If two branches take the same code, the one merged later moves to the next number.

**Prevention level markers:**

- [Automated] = a tool already blocks it
- [Remember] = only written down, must be remembered

[Remember] entries are candidates to upgrade to [Automated] (add lint, a test or a hook) when reviewing the project.

**Upgrading lessons (mandatory):** text in this file is read only when someone remembers to open it; a machine blocks every time.

- A [Remember] entry **hit a second time** (by a person or an agent) must be upgraded in that same fix: into a lint rule with a message that explains the fix, a test, a hook, or a deny rule in `.claude/settings.json`. If it cannot be automated, add a short line to `AGENTS.md` ("Do not" or the "Stack" section; a rule that only applies to one file area goes in `.claude/rules/`), because `AGENTS.md` is always in the agent's context and this file is not.
- The same review comment repeated on 3 or more PRs becomes a lint rule or a CI check; do not comment by hand a fourth time.
- After upgrading, change the entry's marker to [Automated] and note the tool that blocks it.

## Groups

| Code | Group                       |
| ---- | --------------------------- |
| W    | Windows environment, shell  |
| A    | AI agent tools              |
| G    | Git                         |
| D    | Dependabot and dependencies |
| C    | Flaky CI                    |

<!-- Add new error groups (stack-specific, business…) below. -->
