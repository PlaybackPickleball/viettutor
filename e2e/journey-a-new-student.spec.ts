import { expect, test } from "@playwright/test";
import { clearAmiStorage, mockPaidServices } from "./fixtures/seed";
import { dismissGetStarted } from "./helpers/dismissGuide";
import { completePathLesson } from "./helpers/pathLesson";

test.describe("Journey A — New Student", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await clearAmiStorage(page);
  });

  test("welcome → Vietnamese → first Đánh Vần lesson → XP → refresh preserves progress", async ({
    page,
  }) => {
    await page.goto("/");
    await dismissGetStarted(page);
    await expect(page.getByRole("button", { name: "Start with Alphabet" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Set up Vietnamese typing/i })).toBeVisible();
    await page.getByRole("button", { name: "Start with Alphabet" }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await expect(page.getByText(/Southern Vietnamese first/i)).toBeVisible();

    // Dialect
    await page.getByRole("button", { name: /^Continue$/ }).click();
    // Goals — pick alphabet
    await page.getByText(/Alphabet & pronunciation first/i).click();
    await page.getByRole("button", { name: /^Continue$/ }).click();
    // Level (default "Brand new" already selected)
    await page.getByRole("button", { name: /^Continue$/ }).click();
    // Minutes — default 10
    await page.getByRole("button", { name: /^Continue$/ }).click();
    // Mic — skip
    await page.getByRole("button", { name: /Skip and start learning/i }).click();

    // The alphabet goal opens the first letter group.
    await expect(page).toHaveURL(/\/alphabet\/g\/g1/);
    await page.goto("/danh-van");
    await expect(page.getByRole("heading", { name: "Spelling aloud" })).toBeVisible();
    await expect(page.getByTestId("path-xp")).toContainText(/^0\b/);

    await page.goto("/danh-van/path/w0-l01");
    await expect(page.getByRole("heading", { name: /Sound a/i })).toBeVisible();

    await completePathLesson(page);
    await expect(page.getByRole("heading", { name: /Lesson complete/i })).toBeVisible();
    await expect(page.getByText(/\+10 XP/i).first()).toBeVisible();

    await page.goto("/danh-van");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Spelling aloud" })).toBeVisible();
    await expect(page.getByTestId("path-xp")).toContainText(/^[1-9]\d+/);
    await expect(page.getByRole("link", { name: /^(Start|Continue):/ })).toBeVisible();
    // Map is collapsed; open it and assert earned stars (same ★☆☆ as completion)
    await page.getByText(/See all lessons/i).click();
    await expect(page.getByText(/★/).first()).toBeVisible();
  });
});

