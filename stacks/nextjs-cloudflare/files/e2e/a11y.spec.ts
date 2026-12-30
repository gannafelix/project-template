import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Automated accessibility check on the build (docs/12 section 7). Add new main pages to PAGES.
const PAGES = ["/"];
/** Axe levels that fail the test. Lower levels (minor, moderate): see the report, fix them during review. */
const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

for (const pagePath of PAGES) {
  test(`page ${pagePath} has no serious accessibility errors`, async ({ page }) => {
    await page.goto(pagePath);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const blocking = violations.filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ""));
    expect(blocking.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
}
