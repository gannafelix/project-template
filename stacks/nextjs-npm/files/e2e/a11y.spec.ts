import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Automated accessibility check on the build (docs/12 section 7). Add new main pages to PAGES.
const PAGES = ["/"];
/** axe levels that fail the test. For lower levels (minor, moderate), see the report and fix them during reviews. */
const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

for (const pagePath of PAGES) {
  test(`page ${pagePath} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(pagePath);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const blocking = violations.filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ""));
    expect(blocking.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
}
