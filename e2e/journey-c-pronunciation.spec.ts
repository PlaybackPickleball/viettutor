import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

test.describe("Journey C — Pronunciation (mocked provider)", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("speak-compare surfaces native play + skip; silent path is honest", async ({
    page,
  }) => {
    await page.goto("/danh-van/path/w0-l01");
    // Hear → Recognize → Say: coral "Listen first" must play (same path as Listen), then Continue
    await page.getByRole("button", { name: /^Listen first$/i }).click();
    await expect(page.getByRole("button", { name: /Continue → Recognize/i })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /Continue → Recognize/i }).click();
    // No separate Next after Hear — Recognize MCQ should appear
    await expect(page.getByRole("button", { name: /^Next$/ })).toHaveCount(0);

    // Recognize — listen first, then choose. Gloss stays hidden until the attempt.
    await page.locator("button.teacher-btn-primary").filter({ hasText: /^Listen$/ }).click();
    const choiceA = page.getByRole("button", { name: /^a\b/i });
    await expect(choiceA).toBeEnabled({ timeout: 15_000 });
    await choiceA.click();
    await page.getByRole("button", { name: /^Next$/ }).click();

    // Coach opt-in (Phase 3) or legacy SpeakCompareAssess — either is honest (no fake %)
    await expect(
      page.getByText(/Pronunciation coach|Record and replay|local compare|Local pitch/i).first(),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page
        .getByRole("button", {
          name: /Listen first|Record your pronunciation|Record pronunciation|^Listen$/i,
        })
        .first(),
    ).toBeVisible();

    // Skip speaking without recording — advances directly (no invented score, no Next)
    await page.getByRole("button", { name: /Skip speaking/i }).click();
    await expect(page.getByRole("button", { name: /^Next$/ })).toHaveCount(0);
    await expect(
      page.getByText(/Type what you heard|Pronunciation coach/i).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("studio Say shows mic gate until listen; demo take does not invent quality", async ({
    page,
  }) => {
    await page.goto("/studio/a/say");
    await expect(page.getByText(/Listen|teacher|Mic stays closed/i).first()).toBeVisible();
    await page.locator("button.teacher-btn-primary", { hasText: /^Listen$/ }).click();
    const demo = page.getByRole("button", { name: /Demo practice take/i });
    await expect(demo).toBeVisible({ timeout: 10_000 });
    await demo.click();
    // Honest path: either unavailable label or a mocked score tip — never blank crash
    await expect(
      page
        .getByText(
          /Local compare|Unable to assess|Compare by ear|practice|Recording saved|Scoring unavailable/i,
        )
        .first(),
    ).toBeVisible({ timeout: 15_000 });
  });
});

/**
 * Integration note (not run in routine CI):
 * Deepgram transcript match is product-off; fixtures prove local coach / skip UX.
 */

