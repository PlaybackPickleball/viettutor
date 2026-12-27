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
    // Hear → Recognize → Say: "Listen first" plays the sound, then becomes Continue.
    await page.getByRole("button", { name: /^Listen first$/i }).click();
    await expect(page.getByRole("button", { name: /^Continue$/ })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /^Continue$/ }).click();
    // Hearing the sound leads straight to the question.
    await expect(page.getByText("Listen, then answer.")).toBeVisible();

    // Recognize — listen first, then choose. Gloss stays hidden until the attempt.
    await page.getByRole("button", { name: /^Listen$/ }).click();
    const choiceA = page.getByRole("button", { name: /^a\b/i });
    await expect(choiceA).toBeEnabled({ timeout: 15_000 });
    await choiceA.click();
    await page.getByRole("button", { name: /^Next$/ }).click();

    // Coach opt-in (Phase 3) or legacy SpeakCompareAssess — either is honest (no fake %)
    await expect(
      page.getByText(/compare the two/i).first(),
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
    await expect(
      page.getByText(/Type what you hear/i).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("studio Say opens after listening; continuing without recording invents no score", async ({
    page,
  }) => {
    await page.goto("/studio/a/say");
    await expect(page.getByText(/Listen, record yourself/i).first()).toBeVisible();
    await page.getByRole("button", { name: /^Listen$/ }).click();
    const demo = page.getByRole("button", { name: /Continue without recording/i });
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

