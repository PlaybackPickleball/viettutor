import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

test.describe("Quick Translate", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("Bottom nav opens Quick Translate without replacing Continue Learning", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("ẤMi Viet").first()).toBeVisible({ timeout: 15_000 });
    const continueCta = page.locator("a.teacher-btn-primary").first();
    await expect(continueCta).toBeVisible();
    await expect(page.getByText("EN ↔ VI · type or paste")).toHaveCount(0);
    const nav = page.getByRole("navigation", { name: /Primary/i });
    const translate = nav.getByRole("link", { name: /Quick Translate/i });
    await expect(translate).toBeVisible();
    await translate.click();
    await expect(page.getByRole("heading", { name: /Quick Translate/i })).toBeVisible();
    await expect(page.getByLabel(/Text to translate/i)).toBeFocused();
    await expect(translate).toHaveAttribute("aria-current", "page");
  });

  test("local lexicon: quà, dinner ask, friend already ate", async ({ page, context }) => {
    await page.goto("/translate");
    const box = page.getByLabel(/Text to translate/i);
    await expect(box).toBeVisible({ timeout: 15_000 });

    // VI word
    await box.fill("quà");
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByLabel(/Translation result/i)).toContainText(/gift|present/i);
    await expect(page.getByLabel(/Translation result/i)).toContainText(/example/i);

    // Keep result while editing
    await box.fill("Con ăn cơm chưa?");
    await expect(page.getByLabel(/Translation result/i)).toContainText(/gift|present/i);
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByLabel(/Translation result/i)).toContainText(/eaten|eat/i);

    // EN + friend register
    await page.getByRole("button", { name: /To a friend/i }).click();
    await box.fill("I already ate");
    // Ensure EN → VI
    const swap = page.getByRole("button", { name: /Swap/i });
    const dir = page.getByText(/English → Vietnamese|Vietnamese → English/);
    if ((await dir.textContent())?.includes("Vietnamese → English")) {
      await swap.click();
    }
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByLabel(/Translation result/i)).toContainText(/mình ăn rồi/i);

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: /^Copy$/i }).click();
    await expect(page.getByRole("button", { name: /Copied|Copy/i })).toBeVisible();

    // Hear / Slow present (may fail audio in CI — must not be silent-only)
    await expect(page.getByRole("button", { name: /Hear it/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Slow$/i })).toBeVisible();
  });

  test("unknown text shows clear unavailable UX when AI mocked off", async ({ page }) => {
    await page.goto("/translate");
    const box = page.getByLabel(/Text to translate/i);
    await box.fill("xyzzy not a real phrase 999");
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByRole("alert").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("alert").first()).toContainText(
      /not in the local|isn’t configured|unavailable|won’t invent/i,
    );
  });
});
