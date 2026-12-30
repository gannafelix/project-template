import { defineConfig } from "@playwright/test";

// Tests the real UI on the installed Chrome (no separate browser download), run on the BUILD: exactly the code that
// will be deployed, with no per-page compilation while running. Run: npm run e2e
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
/** next build takes 1–3 minutes before the server is up. */
const SERVER_START_TIMEOUT_MS = 300_000;

export default defineConfig({
  testDir: "e2e",
  outputDir: ".screenshots/e2e-results",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: BASE_URL,
    // By default always build and start the build: reusing a running server may mean testing the dev server by mistake
    // (docs/09 C5). To iterate fast locally: run `npm run build && npm run start -- --port 3100` yourself in one
    // terminal, then E2E_REUSE_SERVER=1 npm run e2e (no rebuild). CI does not set this variable, so it always builds.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: SERVER_START_TIMEOUT_MS,
  },
});
