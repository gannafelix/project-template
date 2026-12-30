import { expect, test } from "@playwright/test";

// Security headers (lib/security-headers.ts) are present on the build, and pages do not violate the CSP: adding an
// external service (script, iframe, API) without declaring its host turns this test red.
const PAGES = ["/"];

test("the page has security headers and no X-Powered-By", async ({ page }) => {
  const response = await page.goto("/");
  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toContain("object-src 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

for (const path of PAGES) {
  test(`does not violate the CSP: ${path}`, async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (message.text().includes("Content Security Policy")) violations.push(message.text());
    });
    await page.goto(path);
    // "load", not "networkidle": on a page with many <Link>s Next prefetches continuously, so the network is never
    // idle and the test times out (docs/stack/known-issues.md P5).
    await page.waitForLoadState("load");
    expect(violations).toEqual([]);
  });
}
