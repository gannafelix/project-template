import { expect, test } from "@playwright/test";

test("the home page has exactly one h1 and no JavaScript errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("a page that does not exist returns 404", async ({ page }) => {
  const response = await page.goto("/khong-ton-tai-trang-nay");
  expect(response?.status()).toBe(404);
});
