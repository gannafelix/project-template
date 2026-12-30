// Runs Prettier and ESLint on staged files before each commit (the .githooks/pre-commit hook calls `npx lint-staged`).
//
// Function form, not JSON: when committing many files (formatting everything, bulk renames), the list of absolute paths
// exceeds the Windows command line limit (~8191 characters) and lint-staged reports "The command line is too long"
// (docs/stack/known-issues.md). Above MAX_FILES it runs on the whole folder: a bit slower but it never breaks.
const MAX_FILES = 40;

const quote = (files) => files.map((file) => JSON.stringify(file)).join(" ");

const config = {
  "*.{ts,tsx,js,mjs}": (files) =>
    files.length > MAX_FILES
      ? ["prettier --write --log-level warn .", "eslint --fix"]
      : [`prettier --write --log-level warn ${quote(files)}`, `eslint --fix ${quote(files)}`],
  "*.{json,css,md,yml,yaml}": (files) =>
    files.length > MAX_FILES
      ? "prettier --write --log-level warn ."
      : `prettier --write --log-level warn ${quote(files)}`,
};

export default config;
