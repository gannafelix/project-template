// Tests a stack like a real user: copies the template to a temp folder, creates a project, then runs install → format →
// check from stack.json. The template's CI (.github/workflows/template.yml) runs this script for every stack.
//
//   node tools/test-stack.mjs <stack> [--e2e]
//
// A stack that only applies to an existing project (nextjs-npm) first gets an app from the official tool (SCAFFOLDS),
// then init with --target, exactly as the README says.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const TEMPLATE_ROOT = path.resolve(import.meta.dirname, "..");
// Accents on purpose: the code name must come out as plain ASCII.
const PROJECT_NAME = "Dự án thử";
/** Not copied into the test: git history and the template's own install/build folders. */
const SKIPPED_ENTRIES = new Set([".git", "node_modules", "target", ".next"]);
/**
 * Creates an empty app for stacks applied to an existing project. The version is pinned so results do not change by date.
 * `stockFiles`: default configs from the scaffolding tool, deleted before init so the stack's versions are used (the
 * README says the same).
 */
const SCAFFOLDS = {
  "nextjs-npm": {
    command:
      'npx --yes create-next-app@16.4.6 . --ts --eslint --tailwind --app --no-src-dir --import-alias "@/*" --use-npm --yes --disable-git',
    stockFiles: ["eslint.config.mjs", "next.config.ts", "README.md"],
  },
};

function run(command, cwd) {
  console.log(`\n$ ${command}`);
  const result = spawnSync(command, { cwd, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.error(`Command failed (code ${result.status ?? "?"}): ${command}`);
    process.exit(1);
  }
}

function copyTemplate(destination) {
  cpSync(TEMPLATE_ROOT, destination, {
    recursive: true,
    filter: (source) => !SKIPPED_ENTRIES.has(path.basename(source)),
  });
}

function createProject(stack) {
  const workspace = mkdtempSync(path.join(os.tmpdir(), `template-${stack}-`));
  const project = path.join(workspace, "du-an-thu");
  mkdirSync(project);
  const scaffold = SCAFFOLDS[stack];
  if (scaffold) {
    run(scaffold.command, project);
    for (const file of scaffold.stockFiles) rmSync(path.join(project, file));
    run("git init -q", project);
    run(`node "${path.join(TEMPLATE_ROOT, "init.mjs")}" ${stack} --name "${PROJECT_NAME}" --target .`, project);
  } else {
    copyTemplate(project);
    run("git init -q", project);
    run(`node init.mjs ${stack} --name "${PROJECT_NAME}"`, project);
  }
  return project;
}

const stack = process.argv[2];
if (!stack) {
  console.error("Usage: node tools/test-stack.mjs <stack>");
  process.exit(1);
}

const project = createProject(stack);
const { commands } = JSON.parse(readFileSync(path.join(project, "stack.json"), "utf8"));
// --e2e: also run the e2e tests (needs Chrome; only for stacks whose e2e needs no external service such as a DB).
// stopCheck: the command Claude Code's Stop hook runs; tested here so a wrong command never leaves an agent stuck.
const steps = [commands.install, commands.format, commands.check, commands.stopCheck];
if (process.argv.includes("--e2e")) steps.push(commands.e2e);
for (const step of steps.filter(Boolean)) run(step, project);
console.log(`\nStack ${stack}: create, format and check are all green (${project})`);
