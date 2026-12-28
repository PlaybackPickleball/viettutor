import { expect, test, type Page } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

async function speakTo(page: Page, name: string) {
  await page.getByRole("button", { name: /^Who are you speaking to/ }).click();
  await page.getByRole("radio", { name, exact: true }).check();
  await page.getByRole("button", { name: "Apply context" }).click();
}

test.describe("Quick Translator", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("the Translate tab opens the translator and leaves the Home step alone", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("ẤMi Viet").first()).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /I’m brand new/ }).click();
    const continueCta = page.locator("[data-home-primary]");
    const nextStep = await continueCta.getAttribute("href");
    await expect(page.getByText("EN ↔ VI · type or paste")).toHaveCount(0);
    const nav = page.getByRole("navigation", { name: /Primary/i });
    const translate = nav.getByRole("link", { name: "Translate" });
    await expect(translate).toBeVisible();
    await translate.click();
    await expect(page.getByRole("heading", { name: /^Translate/ })).toBeVisible();
    await expect(page.getByLabel(/Text to translate/i)).toBeFocused();
    await expect(translate).toHaveAttribute("aria-current", "page");
    await expect(page.getByLabel("Source language")).toHaveValue("vi");
    await expect(page.getByLabel("Target language")).toHaveValue("en");
    await nav.getByRole("link", { name: "Home" }).click();
    await expect(continueCta).toHaveAttribute("href", nextStep ?? "");
  });

  test("lesson dictionary, swap, copy, save, and history", async ({ page, context }) => {
    await page.goto("/translate");
    const box = page.getByLabel(/Text to translate/i);
    await expect(box).toBeVisible({ timeout: 15_000 });

    await box.fill("quà");
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByLabel(/Translation result/i)).toContainText(/gift|present/i);

    await page.getByRole("button", { name: /Swap languages/i }).click();
    await expect(box).toHaveValue(/gift|present/i);
    await expect(page.getByLabel(/Translation result/i)).toHaveCount(0);
    await expect(page.getByLabel("Source language")).toHaveValue("en");

    await box.fill("Con ăn cơm chưa?");
    await page.getByLabel("Source language").selectOption("vi");
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByLabel(/Translation result/i)).toContainText(/eaten|eat/i);

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByLabel(/Translation result/i).getByRole("button", { name: /^Copy$/i }).click();
    await expect(
      page.getByLabel(/Translation result/i).getByRole("button", { name: /Copied/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Save word/i }).click();
    await expect(page.getByText(/Saved to vocabulary|Already in your vocabulary/i)).toBeVisible();

    await expect(page.getByRole("button", { name: /Play pronunciation/i })).toBeVisible();
    await expect(page.getByLabel(/Recent translations/i)).toContainText("Con ăn cơm chưa?");

    await page.getByRole("button", { name: /^Clear$/i }).click();
    await expect(box).toHaveValue("");
    await page.getByLabel(/Recent translations/i).getByRole("button", { name: /Con ăn cơm chưa/i }).click();
    await expect(box).toHaveValue("Con ăn cơm chưa?");
  });

  test("unknown text shows a clear error and does not invent a translation", async ({ page }) => {
    await page.goto("/translate");
    const box = page.getByLabel(/Text to translate/i);
    await box.fill("xyzzy not a real phrase 999");
    await page.getByLabel("Source language").selectOption("en");
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByRole("alert").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("alert").first()).toContainText(
      /isn’t configured|unavailable|usage limit|try again/i,
    );
    await expect(page.getByLabel(/Translation result/i)).toHaveCount(0);
  });

  test("English to Vietnamese uses the chosen listener for pronouns", async ({ page }) => {
    await page.goto("/translate");
    const box = page.getByLabel(/Text to translate/i);
    await expect(box).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Source language").selectOption("en");
    await expect(page.getByRole("button", { name: /^Who are you speaking to/ })).toBeVisible();

    await box.fill("Have you eaten yet?");
    await speakTo(page, "Má (Mom)");
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByLabel(/Translation result/i)).toContainText("Má ăn cơm chưa?");

    await speakTo(page, "Child");
    await expect(page.getByLabel(/Translation result/i)).toContainText("Con ăn cơm chưa?");

    await speakTo(page, "Older woman");
    await expect(page.getByLabel(/Translation result/i)).toContainText("Chị ăn cơm chưa?");
  });

  test("character counter and empty input", async ({ page }) => {
    await page.goto("/translate");
    await expect(page.getByText("0/500")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /^Translate$/i }).click();
    await expect(page.getByRole("alert").first()).toContainText(/Type or paste/i);
  });
});
