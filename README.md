# Project standards template

A shared set of working standards for people and AI agents (Claude Code), packaged so every new project has them from day
one: git workflow, testing, security, docs, and automatic guardrails that keep agents from doing the wrong thing.

The template has two parts:

- **Core** (`core/`): technology-independent, every project gets it.
- **Stack** (`stacks/<name>/`): the part specific to one technology: commands, technical standards, a working code
  skeleton, CI.

## What a project gets

| Area             | Content                                                                                                                                                                                | Read more                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Git workflow     | Branches `feat/…` → `staging` → `main`, merged only through PRs. Commands `git-flow.mjs start` / `ship` / `release`. Hooks and a ruleset block direct pushes                           | `docs/11`                       |
| Testing          | Unit, integration and E2E standards. CI blocks `fix` commits without tests, and deleted or skipped tests. Weekly mutation tests                                                        | `docs/12`                       |
| Security         | Checklist, secret scanning (gitleaks, pre-commit hook), Dependabot, high-risk areas marked in `CODEOWNERS`                                                                             | `docs/13`                       |
| Docs             | Requirements log (REQ codes), business rule register (BR codes), technical decisions (ADR), known issues with one file each. CI checks that codes cited in code exist in the registers | `docs/09`, `docs/10`, `docs/14` |
| Diagrams         | C4, ERD, sequence, state… in Mermaid, next to the code. Polished versions for presentations with the diagram-design plugin                                                             | `docs/15`                       |
| AI agents        | `AGENTS.md`, skills (spec, test design, diagrams, finish), review and verification subagents, blocked commands, a check hook before stopping                                           | `AGENTS.md`, `.claude/`         |
| Claude on GitHub | Add the `claude-review` label to have Claude review a PR, or comment `@claude`. Runs on a subscription, no API cost                                                                    | `docs/11` section 8             |
| Teamwork         | Take work through issues, see who is changing what, avoid and resolve conflicts. Opens a reminder issue when a second person joins                                                     | `docs/17`                       |

## Available stacks

| Stack               | Technology                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `nextjs-cloudflare` | Next.js (vinext) on Cloudflare Workers, pnpm monorepo, TypeScript, Tailwind, Drizzle + Postgres                   |
| `nextjs-npm`        | A single Next.js app (App Router) with npm, TypeScript, Tailwind. **Only applies to an existing app** (see below) |
| `rust-axum`         | Rust + Axum + SQLx (SQLite), Docker. On Windows without MSVC, cargo runs in Docker automatically                  |
| `dotnet-postgres`   | C# .NET 10: ASP.NET Core + EF Core + PostgreSQL, a Windows WPF app, Docker Compose + Caddy (tests need Docker)    |

Need another technology (Python, Go…)? Add a stack per `stacks/_mau/README.md`; the core does not change.

## Create a new project

1. On GitHub click **Use this template** → create the repo (preferably private) → clone it.
2. Create the project right in the cloned folder:

   ```bash
   node init.mjs <stack> --name "Project name"                     # code name derived from it: project-name
   node init.mjs <stack> --name "Project name" --slug <code-name>  # or choose the code name
   ```

   init deletes the parts only the template needs (`core/`, `stacks/`, `tools/`, `init.mjs`…).

3. Run the install and check commands init prints at the end (for example `pnpm install`, then `pnpm check`), then make the
   first commit.
4. Create the `staging` branch from `main` and push it. From here on every PR goes into `staging`.

**For `nextjs-npm` only:** create the app first with `npx create-next-app@latest`, delete its default `eslint.config.mjs`,
`next.config.ts` and `README.md`, then run init with `--target .`.

## Apply to an existing project

```bash
node init.mjs nextjs-cloudflare --name "Project name" --target ../old-project
```

- Existing files are **not overwritten** (add `--force` if you want that). init lists the skipped files for you to merge by
  hand, usually `README.md`, lint config and CI.
- Merged automatically: `AGENTS.md` (old content kept at the end), `.gitignore`, `.gitattributes` (only missing lines
  added), `package.json` (missing scripts and packages added, keys that differ from the standard reported).
- Afterwards: format the whole project in **a separate commit** (record its hash in `.git-blame-ignore-revs`), delete
  generated folders (`.next`, `target`…), and run the check command like a fresh clone before pushing.

## Update when the template changes

In a project created from the template, on its own branch, with nothing uncommitted:

```bash
node ../project-template/update.mjs --target .
```

update three-way merges file by file: files you did not change take the new version, files you changed are merged, and
overlapping edits get `<<<<<<<` markers and are reported. It does not touch `README.md` or the project's own files. Then:
`git diff` → fix conflicts → format → check → commit.

<details>
<summary>Projects created before <code>.template.json</code> existed</summary>

Create `.template.json` by hand (`stack`, `name`, `slug`, `ownFiles`), then run update with
`--from <template commit near the day it was applied>`. Repos made with "Use this template" do not need this: update finds
the base commit by itself.

</details>

## Report bugs, suggest features

- Open an issue with the **Bug report** or **Feature request** form. New issues get the `pending-approval` label; the repo
  owner changes it to `approved` when they agree, or closes the issue with a reason. How to open a PR:
  [CONTRIBUTING](.github/CONTRIBUTING.md).
- Security vulnerabilities: report privately per [SECURITY](.github/SECURITY.md), do not open a public issue.

## Develop the template

<details>
<summary>How the template works</summary>

- `stack.json` at the project root is the only place that declares commands (`commands.install`, `check`, `e2e`…) and the
  tools run on each edited file (`fileHooks`). Hooks, skills and scripts all read it; none hardcode `pnpm` or `cargo`.
- The core's `AGENTS.md` has the slots `<!-- STACK:DOCS -->` and `<!-- STACK:RULES -->`, which init fills from the stack's
  `AGENTS.stack.md`. The stack's `dependabot.yml` and `gitignore` are appended to the core's files; its `docs/` is copied to
  `docs/stack/`.
- Tokens in files: `{{PROJECT_NAME}}` → `--name`; `{{SLUG}}` → `project-name`; `{{SLUG_SNAKE}}` → `project_name`;
  `{{SLUG_PASCAL}}` → `ProjectName`. File names containing `__SLUG__` get the code name. Binary files stay as they are.
- init writes `.template.json` (template version, stack, name, files the project had before) so update knows the merge base.

</details>

<details>
<summary>Test stacks and keep versions fresh</summary>

```bash
node --test tools/*.test.mjs             # tests for init, update, git-flow and the check scripts
node tools/test-stack.mjs <stack>        # create in a temp folder → install → format → check, like a real user
node tools/update-versions.mjs --check   # list outdated actions and npm packages in every stack's skeleton
node tools/update-versions.mjs           # upgrade within the same major, then run test-stack
```

- CI (`.github/workflows/template.yml`) runs test-stack for every stack on push, on PRs and weekly, because dependencies
  drift even when the template does not change. For a new stack: add it to the workflow's matrix **and** to the required
  checks of the ruleset protecting `main`.
- Dependabot cannot scan the stacks' skeletons, so CI runs `update-versions --check` weekly: red means there are new
  versions. New majors are only listed, never upgraded automatically.
- Every change to `main` goes through a PR with green CI.

</details>

## License

[MIT-0](LICENSE): use, modify, sell, no attribution needed. init deletes `LICENSE` when creating a project; each project
chooses its own license.
