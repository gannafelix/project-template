// Runs cargo locally; on Windows without Visual Studio Build Tools (no MSVC cl.exe / link.exe) it runs the same command
// in Docker (image rust:1-slim). This way `commands.check` runs on every machine (docs/stack/known-issues.md).
//   node scripts/cargo.mjs <cargo arguments…>     example: node scripts/cargo.mjs test --locked
// Force Docker: CARGO_DOCKER=1. The crate cache and the build folder live in the project's own Docker volumes.
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PROJECT = path.basename(ROOT).toLowerCase().replace(/[^a-z0-9-]/g, "-");
const RUST_IMAGE = "rust:1-slim";
const args = process.argv.slice(2);

function hasMsvc() {
  if (process.platform !== "win32") return true;
  return spawnSync("where", ["cl.exe"], { stdio: "ignore", shell: true }).status === 0;
}

function runNative() {
  return spawnSync("cargo", args, { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" });
}

function runDocker() {
  // rustfmt and clippy are not in the slim image: install them when needed (fast; every new container reinstalls them).
  const needsComponent = args[0] === "fmt" || args[0] === "clippy";
  const cargo = ["cargo", ...args].map((part) => `'${part.replace(/'/g, "'\\''")}'`).join(" ");
  const script = `${needsComponent ? "rustup component add rustfmt clippy >/dev/null 2>&1; " : ""}${cargo}`;
  return spawnSync(
    "docker",
    [
      "run", "--rm",
      "-v", `${ROOT}:/app`,
      "-v", `${PROJECT}-cargo:/usr/local/cargo/registry`,
      "-v", `${PROJECT}-target:/target`,
      "-e", "CARGO_TARGET_DIR=/target",
      "-w", "/app",
      RUST_IMAGE, "sh", "-c", script,
    ],
    // Git Bash turns the path /app into C:/Program Files/Git/app unless this is disabled.
    { cwd: ROOT, stdio: "inherit", env: { ...process.env, MSYS_NO_PATHCONV: "1" } },
  );
}

const useDocker = process.env.CARGO_DOCKER === "1" || !hasMsvc();
const result = useDocker ? runDocker() : runNative();
process.exit(result.status ?? 1);
