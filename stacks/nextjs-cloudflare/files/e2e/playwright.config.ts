import path from "node:path";
import { defineConfig } from "@playwright/test";

// Tests the real UI on the installed Chrome (no browser download), against the BUILD: exactly the code that will be
// deployed, and no compiling page by page while running. Run: pnpm e2e
const ROOT = path.join(import.meta.dirname, "..");
const WEB_URL = process.env.WEB_URL ?? "http://localhost:5174";
const WEB_PORT = new URL(WEB_URL).port;
/** vite build takes 1–2 minutes before the server is up. */
const SERVER_START_TIMEOUT_MS = 300_000;

export default defineConfig({
  testDir: ".",
  outputDir: path.join(ROOT, ".screenshots", "e2e-results"),
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: WEB_URL,
    channel: "chrome",
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `pnpm --filter web build && pnpm --filter web start --port ${WEB_PORT} --strictPort`,
    url: WEB_URL,
    cwd: ROOT,
    // By default always build and start the build: reusing a running server may mean testing the dev server by mistake
    // (docs/stack/known-issues.md R18). To iterate fast locally: run the webServer command above in one terminal, then
    // E2E_REUSE_SERVER=1 pnpm e2e (no rebuild). CI does not set this variable, so it always builds fresh.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: SERVER_START_TIMEOUT_MS,
  },
});
