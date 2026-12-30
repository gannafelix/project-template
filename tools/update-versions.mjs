// Keeps versions in the stacks' skeletons fresh. Dependabot cannot: it only scans .github/workflows at the repo root (not
// stacks/*/files/.github), and the skeleton's Cargo.toml contains the {{SLUG}} token.
//
//   node tools/update-versions.mjs           upgrade actions (SHA + comment) and npm packages to the latest SAME MAJOR
//   node tools/update-versions.mjs --check   only list; exits 1 if anything is outdated (weekly CI)
//
// New majors are only listed for manual review (they may break). After upgrading: node tools/test-stack.mjs <stack>.
// Needs npm and a logged-in gh (GitHub CLI), or GH_TOKEN in CI.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CHECK_ONLY = process.argv.includes("--check");
const SKIPPED_DIRS = new Set([".git", "node_modules", "target", ".next"]);
/** `uses: owner/repo@<sha40> # <ref>`: the ref is a version tag (v1.2.3) or a branch (stable). */
const PINNED_ACTION = /uses: ([\w.-]+\/[\w.-]+)@([0-9a-f]{40}) # (\S+)/g;
/** Upgradable npm versions: "1.2.3", "^1.2.3", "~1.2.3". Skips "workspace:*", "latest" and complex ranges. */
const NPM_RANGE = /^([~^]?)(\d+)\.(\d+)\.(\d+)$/;
const DEPENDENCY_SECTIONS = ["dependencies", "devDependencies"];

const gh = (endpoint) => JSON.parse(execFileSync("gh", ["api", endpoint], { encoding: "utf8" }));
const STABLE_VERSION = /^\d+\.\d+\.\d+$/;

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (SKIPPED_DIRS.has(name)) return [];
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

const majorOf = (version) => Number(version.replace(/^v/, "").split(".")[0]);
const isVersionTag = (ref) => /^v?\d+(\.\d+)*$/.test(ref);

/** Latest tag with the same major as `current`, and the latest tag overall, from the repo's releases. */
function latestTags(repo, current) {
  const tags = gh(`repos/${repo}/releases?per_page=50`)
    .filter((release) => !release.prerelease && !release.draft && isVersionTag(release.tag_name))
    .map((release) => release.tag_name);
  return { sameMajor: tags.find((tag) => majorOf(tag) === majorOf(current)) ?? current, newest: tags[0] ?? current };
}

/** Cached by repo@ref: the same action appears in many workflows. */
const actionCache = new Map();
function resolveAction(repo, ref) {
  const key = `${repo}@${ref}`;
  if (!actionCache.has(key)) {
    const { sameMajor, newest } = isVersionTag(ref) ? latestTags(repo, ref) : { sameMajor: ref, newest: ref };
    const sha = gh(`repos/${repo}/commits/${sameMajor}`).sha;
    actionCache.set(key, { ref: sameMajor, sha, newest });
  }
  return actionCache.get(key);
}

function updateWorkflow(file, report) {
  const text = readFileSync(file, "utf8");
  const updated = text.replace(PINNED_ACTION, (line, repo, sha, ref) => {
    const latest = resolveAction(repo, ref);
    if (latest.newest !== latest.ref) report.major.push(`${repo}: ${latest.ref} → ${latest.newest} (new major)`);
    if (latest.sha === sha) return line;
    report.updates.push(`${path.relative(ROOT, file)}: ${repo} ${ref} → ${latest.ref}`);
    return `uses: ${repo}@${latest.sha} # ${latest.ref}`;
  });
  if (!CHECK_ONLY && updated !== text) writeFileSync(file, updated);
}

/** Package document from the npm registry (over HTTP: no dependency on the npm CLI or the Windows shell). */
const packageCache = new Map();
async function fetchPackage(name) {
  if (!packageCache.has(name)) {
    const response = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2F")}`);
    if (!response.ok) throw new Error(`npm registry ${response.status} for ${name}`);
    packageCache.set(name, await response.json());
  }
  return packageCache.get(name);
}

const compareVersions = (a, b) => {
  const [x, y] = [a, b].map((version) => version.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/**
 * Latest version allowed: "~x.y.z" only takes patches (pinned on purpose, e.g. TypeScript for typescript-eslint);
 * "^x.y.z" and an exact "x.y.z" stay within the major. The prefix is kept.
 */
async function resolveNpm(name, range) {
  const [, prefix, major, minor] = NPM_RANGE.exec(range) ?? [];
  const document = await fetchPackage(name);
  const allowed = Object.keys(document.versions)
    .filter((version) => STABLE_VERSION.test(version))
    .filter((version) => {
      const [vMajor, vMinor] = version.split(".");
      return vMajor === major && (prefix !== "~" || vMinor === minor);
    })
    .sort(compareVersions);
  return { wanted: `${prefix}${allowed.at(-1) ?? range.replace(/^[~^]/, "")}`, newest: document["dist-tags"].latest };
}

/** Upgrades every dependencies/devDependencies entry in an object (package.json, or packageJson in stack.json). */
async function updateDependencies(holder, label, report) {
  for (const section of DEPENDENCY_SECTIONS) {
    for (const [name, range] of Object.entries(holder[section] ?? {})) {
      if (!NPM_RANGE.test(range)) continue;
      const { wanted, newest } = await resolveNpm(name, range);
      if (majorOf(newest) > majorOf(range.replace(/^[~^]/, ""))) {
        report.major.push(`${label}: ${name} ${range} → ${newest} (new major)`);
      }
      if (wanted === range) continue;
      report.updates.push(`${label}: ${name} ${range} → ${wanted}`);
      holder[section][name] = wanted;
    }
  }
}

async function updateJson(file, report) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const label = path.relative(ROOT, file);
  const holders = path.basename(file) === "stack.json" ? [data.packageJson, data.packageJsonRequired] : [data];
  const before = report.updates.length;
  for (const holder of holders.filter(Boolean)) await updateDependencies(holder, label, report);
  if (!CHECK_ONLY && report.updates.length > before) writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

const report = { updates: [], major: [] };
for (const file of listFiles(ROOT)) {
  const relative = path.relative(ROOT, file).replaceAll("\\", "/");
  if (/\.ya?ml$/.test(file) && relative.includes(".github/workflows/")) updateWorkflow(file, report);
  else if (path.basename(file) === "package.json" || path.basename(file) === "stack.json")
    await updateJson(file, report);
}

const unique = (lines) => [...new Set(lines)];
console.log(
  report.updates.length
    ? `${CHECK_ONLY ? "Outdated" : "Upgraded"} (same major):\n  ${report.updates.join("\n  ")}`
    : "Every version is the latest of its major.",
);
if (report.major.length) console.log(`New majors (review by hand, may break):\n  ${unique(report.major).join("\n  ")}`);
if (!CHECK_ONLY && report.updates.length)
  console.log("Next: format, then node tools/test-stack.mjs <stack> for every changed stack.");
if (CHECK_ONLY && report.updates.length) process.exit(1);
