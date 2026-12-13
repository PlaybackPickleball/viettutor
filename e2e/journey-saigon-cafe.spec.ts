import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { dismissGetStarted } from "./helpers/dismissGuide";

test.describe("Saigon café Xin chào pilot", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("mission Home → finish without mic; next lesson opens", async ({ page }) => {
    await page.goto("/learn/u1-l01");
    await dismissGetStarted(page);

    await expect(page.getByRole("heading", { name: /Say hello at a Saigon café/i })).toBeVisible();
    await page.getByRole("button", { name: /Hear the greeting/i }).click();

    // Build: reverse order first, then correct
    await page.getByRole("button", { name: /^chào/i }).click();
    await page.getByRole("button", { name: /^Xin/i }).click();
    await page.getByRole("button", { name: /^Check$/i }).click();
    await expect(page.getByText(/Try again|build Xin|Add chào|right words|huyền/i).first()).toBeVisible();

    await page.getByRole("button", { name: /^Clear$/i }).click();
    await page.getByRole("button", { name: /^Xin/i }).click();
    await page.getByRole("button", { name: /^chào/i }).click();
    await page.getByRole("button", { name: /^Check$/i }).click();

    // Challenge: missing huyền via type path
    await expect(page.getByText(/Your turn|greet them/i).first()).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: /Prefer to type/i }).click();
    await page.getByPlaceholder(/diacritics/i).fill("xin chao");
    await page.getByRole("button", { name: /^Check$/i }).click();
    await expect(page.getByText(/huyền mark: chào/i)).toBeVisible();

    await page.getByPlaceholder(/diacritics/i).fill("Xin chào");
    await page.getByRole("button", { name: /^Check$/i }).click();

    await expect(page.getByText(/You can now say hello in Vietnamese/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Next: Tôi tên là/i })).toBeVisible();

    // Optional vowel follow-up is labeled practice, not the greeting check
    await page.getByRole("button", { name: /Practice the vowel a/i }).click();
    await expect(page.getByRole("heading", { name: /Practice the vowel a/i })).toBeVisible();
    await page.getByRole("button", { name: /Back to finish/i }).click();

    await page.getByRole("link", { name: /Next: Tôi tên là/i }).click();
    await expect(page).toHaveURL(/\/learn\/u1-l02/);
  });

  test("completion persists without duplicate XP farming on revisit", async ({ page }) => {
    await page.goto("/learn/u1-l01");
    await dismissGetStarted(page);
    await expect(page.getByRole("heading", { name: /Say hello at a Saigon café/i })).toBeVisible();
    await page.getByRole("button", { name: /Hear the greeting/i }).click();
    await page.getByRole("button", { name: /^Xin/i }).click();
    await page.getByRole("button", { name: /^chào/i }).click();
    await page.getByRole("button", { name: /^Check$/i }).click();
    await expect(page.getByText(/Your turn|greet them/i).first()).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: /^Xin/i }).click();
    await page.getByRole("button", { name: /^chào/i }).click();
    await page.getByRole("button", { name: /^Check$/i }).click();
    await expect(page.getByText(/You can now say hello/i)).toBeVisible();
    await expect(page.getByText(/replay does not add XP|Progress saved/i).first()).toBeVisible();

    await page.goto("/learn/u1-l01");
    await dismissGetStarted(page);
    await expect(page.getByRole("heading", { name: /Say hello at a Saigon café/i })).toBeVisible();
    await expect(page.getByText(/finished this before|replay anytime/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });
});
