import { expect, test } from "@playwright/test";
import {
  clearAmiStorage,
  mockPaidServices,
  seedEnglishLearner,
  seedVietnameseLearner,
} from "./fixtures/seed";
import { dismissGetStarted } from "./helpers/dismissGuide";

test.describe("Journey E — English Course hidden", () => {
  test("welcome offers Vietnamese and hides English learning", async ({ page }) => {
    await mockPaidServices(page);
    await clearAmiStorage(page);
    await page.goto("/");
    await dismissGetStarted(page);
    await expect(page.getByRole("button", { name: "Start with Alphabet" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Học Tiếng Anh/i })).toHaveCount(0);
    await expect(page.getByText(/English for Vietnamese speakers/i)).toHaveCount(0);
  });

  test("English routes and a saved English course open Vietnamese", async ({ page }) => {
    await mockPaidServices(page);
    await seedEnglishLearner(page);
    await page.goto("/en");
    await expect(page).not.toHaveURL(/\/en(\/|$)/);
    await expect(page.getByText(/Học tiếng Anh|Chào buổi sáng/i)).toHaveCount(0);
    await page.goto("/en/lessons");
    await expect(page).not.toHaveURL(/\/en(\/|$)/);
    await page.goto("/en/speak");
    await expect(page).not.toHaveURL(/\/en(\/|$)/);
  });

  test("Vietnamese home has no course switch", async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
    await page.goto("/");
    await dismissGetStarted(page);
    await expect(page.getByText("ẤMi Viet").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("link", { name: /Switch course/i })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: /Primary/i })).toContainText("Learn");
    await expect(page.getByRole("navigation", { name: /Primary/i })).not.toContainText("Trang chủ");
  });
});
