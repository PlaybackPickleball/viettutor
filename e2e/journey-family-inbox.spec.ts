import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { dismissGetStarted } from "./helpers/dismissGuide";

test.describe("Family Inbox MVP", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
  });

  test("first visit Home chooser: heritage → inbox", async ({ page }) => {
    // Seeded learner with no pathChoice / no lastViTrack → Home chooser.
    await seedVietnameseLearner(page);
    await page.goto("/");
    await dismissGetStarted(page);
    await expect(page.getByRole("button", { name: /I’m brand new/ })).toBeVisible();
    await page.getByRole("button", { name: /I understand some Vietnamese/i }).click();
    await expect(page.locator("[data-home-primary]")).toHaveAttribute("href", /\/family-inbox/);
  });

  test("dinner mission: hear → decode → send reply without speaking; 375px", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/family-inbox/m/dinner-ma");
    await expect(page.getByRole("heading", { name: /Dinner with Má/i })).toBeVisible();

    await page.getByRole("button", { name: "Listen first" }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    await page.getByRole("button", { name: "Whether you have eaten yet" }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "ă", exact: true }).last().click();
    await expect(page.getByRole("button", { name: /Build a reply/i })).toBeVisible();
    await page.getByRole("button", { name: /Build a reply/i }).click();

    await page.getByRole("button", { name: /^Dạ,/ }).click();
    await page.getByRole("button", { name: /^con$/ }).click();
    await page.getByRole("button", { name: /^ăn$/ }).click();
    await page.getByRole("button", { name: /^rồi\.$/ }).click();
    await page.getByRole("button", { name: /Send practice reply/i }).click();
    await expect(page.getByText(/Con ăn gì vậy/).first()).toBeVisible();
    await page.getByRole("button", { name: "Finish" }).click();
    await expect(page.getByText(/You understood Má’s dinner question and replied/).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(/You understood Má’s dinner question and replied/).first()).toBeVisible();
  });

  test("accent hint on an→ăn; natural meaning reply accepted", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/family-inbox/m/dinner-ma");
    await page.getByRole("button", { name: "Listen first" }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByRole("button", { name: "Whether you have eaten yet" }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "ă", exact: true }).last().click();
    await page.getByRole("button", { name: /Build a reply/i }).click();

    await page.getByRole("button", { name: /Type instead/i }).click();
    await page.getByLabel(/Type your reply/i).fill("con an roi");
    await page.getByRole("button", { name: /Send practice reply/i }).click();
    await expect(page.getByText(/The vowel is ă here: ăn/i).first()).toBeVisible();

    await page.getByLabel(/Type your reply/i).fill("Con ăn rồi.");
    await page.getByRole("button", { name: /Send practice reply/i }).click();
    await expect(page.getByText(/Con ăn gì vậy/).first()).toBeVisible();
  });

  test("messages not gated behind alphabet; Learn links to the inbox", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/learn");
    await expect(page.getByRole("link", { name: /Family Inbox/ })).toBeVisible();
    await page.goto("/family-inbox");
    await expect(page.getByRole("heading", { name: /Family Inbox/i })).toBeVisible();
  });
});