import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { completePathLesson } from "./helpers/pathLesson";

test.describe("Journey B — Returning Student", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page, { returning: true });
  });

  test("sees completed first lesson, resumes next, mastery updates", async ({ page }) => {
    await page.goto("/danh-van");
    await expect(page.getByRole("heading", { name: "Spelling aloud" })).toBeVisible();
    await expect(page.getByTestId("path-xp")).toContainText(/^10\b/);

    // Next lesson CTA after Sound a · map collapsed but stars visible when opened
    await expect(page.getByRole("link", { name: /^(Start|Continue):/ })).toBeVisible();
    await page.getByText(/See all lessons/i).click();
    await expect(page.getByText(/Sound a/i).first()).toBeVisible();
    await expect(page.getByText("★★★").first()).toBeVisible();

    await page.goto("/danh-van/path/w0-l02");
    await expect(page.getByRole("heading", { name: "Letter b → ba" })).toBeVisible();
    await completePathLesson(page);
    await expect(page.getByRole("heading", { name: /Lesson complete/i })).toBeVisible();
    // Completion uses the same ★☆☆ alphabet as the map
    await expect(page.getByText(/★/).first()).toBeVisible();

    await page.goto("/danh-van");
    const xp = Number.parseInt(await page.getByTestId("path-xp").innerText(), 10);
    expect(xp).toBeGreaterThanOrEqual(20);
  });
});
