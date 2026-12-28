import { expect, test, type Page } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function greet(page: Page, words: string[]) {
  for (const word of words) await page.getByRole("button", { name: new RegExp(`^${word}`, "i") }).click();
  await button(page, "Check").click();
}

/** The café lesson has two graded questions. */
async function playCafe(page: Page, mistakes: boolean) {
  await page.goto("/learn/u1-l01");
  await button(page, "Hear the greeting").click();
  if (mistakes) {
    await greet(page, ["chào", "Xin"]);
    await button(page, "Clear").click();
  }
  await greet(page, ["Xin", "chào"]);
  await expect(page.getByRole("heading", { name: "Your turn: greet them" })).toBeVisible();
  await greet(page, ["Xin", "chào"]);
  await expect(page.getByText(/You can now say hello in Vietnamese/)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await mockPaidServices(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedVietnameseLearner(page);
});

test("stars follow first answers, and a worse replay keeps the best", async ({ page }) => {
  const selected = page.getByRole("region", { name: "Selected lesson" });
  const starsOnMap = async (text: string) => {
    await page.goto("/learn");
    await page.locator('[data-chapter="saigon"]').click();
    await page.locator('[data-checkpoint="u1-l01"]').click();
    await expect(selected).toContainText(text);
  };

  await playCafe(page, true);
  await expect(page.getByText("1 of 3 stars", { exact: true })).toBeVisible();
  await starsOnMap("1 of 3 stars");

  await playCafe(page, false);
  await expect(page.getByText("3 of 3 stars · New best score")).toBeVisible();

  await playCafe(page, true);
  await expect(page.getByText("1 of 3 stars · Your best is 3")).toBeVisible();
  await starsOnMap("3 of 3 stars");
  await page.goto("/profile");
  await expect(page.getByText("1 of 6 stamps collected")).toHaveCount(0);
});

test("Translate waits for Enter or the button before using the provider", async ({ page }) => {
  let calls = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/translate") && request.method() === "POST") calls += 1;
  });
  await page.goto("/translate");
  await page.getByLabel("Source language").selectOption("en");
  await expect(page.getByLabel("Who are you speaking to?")).toHaveValue("neutral");
  const box = page.getByLabel(/Text to translate/);
  await box.pressSequentially("the ferry leaves at noon");
  await page.waitForTimeout(1500);
  expect(calls).toBe(0);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  await box.press("Enter");
  await expect.poll(() => calls).toBe(1);
  await expect(page.getByRole("alert").first()).toContainText(/isn’t configured/);
});

test("Settings switches hide the art, stop motion, and stay after a reload", async ({ page }) => {
  await page.goto("/practice");
  await expect(page.locator(".hero-art").first()).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("switch", { name: /Simplified artwork/ }).click();
  await page.getByRole("switch", { name: /Reduced motion/ }).click();
  await button(page, "Large").click();
  await page.reload();
  await expect(page.getByRole("switch", { name: /Simplified artwork/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("switch", { name: /Reduced motion/ })).toHaveAttribute("aria-checked", "true");

  const artRequests: string[] = [];
  page.on("request", (request) => {
    if (/\/(art|journey)\/.*\.webp/.test(request.url())) artRequests.push(request.url());
  });
  await page.goto("/practice");
  await expect(page.locator(".hero-art").first()).toBeHidden();
  await page.goto("/learn");
  await expect(page.locator('[data-state="current"]')).toBeVisible();
  await expect(page.locator('[data-state="current"] .animate-gentlePulse')).toBeHidden();
  expect(artRequests).toEqual([]);
  const size = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  expect(size).toBe("18px");
});
