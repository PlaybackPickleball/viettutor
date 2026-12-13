import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { dismissGetStarted } from "./helpers/dismissGuide";

test.describe("Family Inbox MVP", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
  });

  test("first visit Home chooser: heritage → inbox; café secondary", async ({ page }) => {
    // Seeded learner with no pathChoice / no lastViTrack → Home chooser.
    await seedVietnameseLearner(page);
    await page.goto("/");
    await dismissGetStarted(page);
    await expect(page.getByText(/How do you know Vietnamese/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("link", { name: /Saigon café/i })).toBeVisible();
    await page.getByRole("button", { name: /I understand some Vietnamese/i }).click();
    await expect(page.getByRole("link", { name: /Try a family message/i })).toBeVisible();
  });

  test("dinner mission: hear → decode → send reply; Skip speaking; 375px", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/family-inbox/m/dinner-ma");
    await expect(page.getByRole("heading", { name: /Dinner with Má/i })).toBeVisible();

    await page.getByRole("button", { name: /Couldn’t hear · continue anyway/i }).click();
    await page.getByRole("button", { name: /Play voice note/i }).click();

    await expect(page.getByText(/Decode the useful word/i)).toBeVisible();
    await page.getByRole("button", { name: /short uh/i }).click();
    await expect(page.getByRole("button", { name: /Build a reply/i })).toBeVisible();
    await page.getByRole("button", { name: /Build a reply/i }).click();

    await page.getByRole("button", { name: /^Dạ,/ }).click();
    await page.getByRole("button", { name: /^con$/ }).click();
    await page.getByRole("button", { name: /^ăn$/ }).click();
    await page.getByRole("button", { name: /^rồi\.$/ }).click();
    await page.getByRole("button", { name: /Skip speaking/i }).click();
    await page.getByRole("button", { name: /Send practice reply/i }).click();
    await expect(page.getByText(/Tốt quá/i).first()).toBeVisible();
    await page.getByRole("button", { name: /^Done$/i }).click();
    await expect(page.getByText(/You read and replied to a dinner text/i).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(/You read and replied to a dinner text|Message handled/i).first()).toBeVisible();
  });

  test("accent hint on an→ăn; natural meaning reply accepted", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/family-inbox/m/dinner-ma");
    await page.getByRole("button", { name: /Couldn’t hear/i }).click();
    await page.getByRole("button", { name: /Play voice note/i }).click();
    await page.getByRole("button", { name: /short uh/i }).click();
    await page.getByRole("button", { name: /Build a reply/i }).click();

    await page.getByRole("button", { name: /Type instead/i }).click();
    await page.getByLabel(/Type your reply/i).fill("con an roi");
    await page.getByRole("button", { name: /Skip speaking/i }).click();
    await page.getByRole("button", { name: /Send practice reply/i }).click();
    await expect(page.getByText(/The vowel is ă here: ăn/i).first()).toBeVisible();

    await page.getByLabel(/Type your reply/i).fill("Con ăn rồi.");
    await page.getByRole("button", { name: /Send practice reply/i }).click();
    await expect(page.getByText(/Tốt quá/i).first()).toBeVisible();
    await expect(page.getByText(/Natural reply/i).first()).toBeVisible();
  });

  test("messages not gated behind alphabet; Learn exposes inbox first", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/learn");
    await expect(page.getByRole("link", { name: /Open Family Inbox/i })).toBeVisible();
    await page.goto("/family-inbox");
    await expect(page.getByRole("heading", { name: /Tin nhắn gia đình/i })).toBeVisible();
  });
});