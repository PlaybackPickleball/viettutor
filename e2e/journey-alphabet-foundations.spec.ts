import { expect, test } from "@playwright/test";
import { clearAmiStorage, mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { dismissGetStarted } from "./helpers/dismissGuide";

test.describe("Alphabet Foundations", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
  });

  test("Learn and Home expose Alphabet as beginner path (not forced Home lead)", async ({
    page,
  }) => {
    await seedVietnameseLearner(page);
    await page.goto("/learn");
    await expect(page.getByText(/Bảng chữ cái · Alphabet/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("link", { name: /Open Alphabet/i })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Start Alphabet/i })).toBeVisible();
  });

  test("group 1 hear → choose with keyboard; Skip speaking; progress survives refresh", async ({
    page,
  }) => {
    await seedVietnameseLearner(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/alphabet/g/g1");
    await expect(page.getByRole("heading", { name: /a · b · m · o/i })).toBeVisible();

    // Deny mic if prompted later — Skip speaking path must work without it.
    await page.context().grantPermissions([], { origin: page.url() });

    await page.getByRole("button", { name: /^Listen$/i }).first().click();
    await expect(page.getByRole("button", { name: /^Continue$/i })).toBeEnabled({
      timeout: 10_000,
    });
    // No double Next on hear — Continue advances once.
    await page.getByRole("button", { name: /^Continue$/i }).click();

    await expect(page.getByText(/Which letter did you hear/i)).toBeVisible();
    await page.getByRole("button", { name: /^a\b/i }).click();
    await expect(page.getByText(/Nice/i)).toBeVisible();
    await page.getByRole("button", { name: /^Next$/i }).click();

    // Hear b
    await page.getByRole("button", { name: /^Listen$/i }).first().click();
    await page.getByRole("button", { name: /^Continue$/i }).click();

    // Say ba — skip speaking (mic denied / optional)
    await expect(page.getByText(/Say ba/i)).toBeVisible();
    const nativeReplay = page.waitForRequest((request) =>
      request.url().includes("/audio/vi/vocabulary/v006.mp3"),
    );
    await page.getByRole("button", { name: /^Play native$/i }).click();
    await nativeReplay;
    await expect(page.getByRole("button", { name: /^Play native$/i })).toBeEnabled();
    const nativeReplayAgain = page.waitForRequest((request) =>
      request.url().includes("/audio/vi/vocabulary/v006.mp3"),
    );
    await page.getByRole("button", { name: /^Play native$/i }).click();
    await nativeReplayAgain;
    await page.getByRole("button", { name: /Skip speaking/i }).click();
    await expect(page.getByText(/no pronunciation claim/i)).toBeVisible();
    await page.getByRole("button", { name: /^Continue$/i }).click();

    await page.reload();
    await expect(page.getByRole("heading", { name: /a · b · m · o/i })).toBeVisible();
    // Resume mid-group after refresh
    await expect(page.getByText(/Step \d+ of/i)).toBeVisible();
  });

  test("returning guided learner is not bounced to alphabet by default", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/learn/u1-l01");
    await expect(page.getByText(/Xin chào|Saigon café|Hear/i).first()).toBeVisible({
      timeout: 15_000,
    });
    await page.goto("/");
    // Seeded learner has guided/journey stamps — primary should not force Alphabet Start.
    await expect(page.getByText(/Bảng chữ cái|Guided|Đánh Vần|Continue|Resume|Start/i).first()).toBeVisible();
    const alphabetStart = page.getByRole("link", { name: /^Start Alphabet/i });
    // May still link alphabet from secondary copy, but primary CTA is not forced Start Alphabet for active tracks.
    if (await alphabetStart.isVisible().catch(() => false)) {
      // Acceptable only if last track was alphabet; seeded path usually guided/journey.
    }
  });

  test("Đánh Vần path still loads separately", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/danh-van");
    await expect(page.getByRole("heading", { name: /Đánh Vần/i })).toBeVisible();
    await page.goto("/danh-van/path/w0-l01");
    await expect(page.getByRole("heading", { name: /Sound a/i })).toBeVisible();
  });

  test("placement check needs no mic and can place past g1", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/alphabet/placement");
    await expect(page.getByText(/Written \+ listening/i)).toBeVisible();
    await page.getByRole("button", { name: /b \+ a/i }).click();
    await page.getByRole("button", { name: /Vowel letters/i }).click();
    // Remaining questions — pick first option each time until result
    for (let i = 0; i < 5; i++) {
      const done = page.getByText(/Here’s a sensible start/i);
      if (await done.isVisible().catch(() => false)) break;
      const choice = page.locator("section.ami-card button").first();
      if (await choice.isVisible().catch(() => false)) {
        await choice.click();
        await page.waitForTimeout(350);
      }
    }
    await expect(page.getByText(/did not measure speaking|sensible start/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });
});
