import { expect, test, type Page } from "@playwright/test";
import { expectPhoneLayout } from "./helpers/layout";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function greet(page: Page, words: string[]) {
  for (const word of words) await page.getByRole("button", { name: new RegExp(`^${word}`, "i") }).click();
  await button(page, "Check").click();
}

/** The café lesson has two graded questions. */
async function playCafe(page: Page, mistakes: boolean) {
  await page.goto("/learn/u1-l01");
  await button(page, "Hear the greeting").click();
  if (mistakes) {
    await greet(page, ["chào", "Xin"]);
    await button(page, "Clear").click();
  }
  await greet(page, ["Xin", "chào"]);
  await expect(page.getByRole("heading", { name: "Your turn: greet them" })).toBeVisible();
  await greet(page, ["Xin", "chào"]);
  await expect(page.getByText(/You can now say hello in Vietnamese/)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await mockPaidServices(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedVietnameseLearner(page);
});

test("stars follow first answers, and a worse replay keeps the best", async ({ page }) => {
  const selected = page.getByRole("region", { name: "Selected lesson" });
  const starsOnMap = async (text: string) => {
    await page.goto("/learn");
    await page.locator('[data-chapter="saigon"]').click();
    await page.locator('[data-checkpoint="u1-l01"]').click();
    await expect(selected).toContainText(text);
  };

  await playCafe(page, true);
  await expect(page.getByText("1 of 3 stars", { exact: true })).toBeVisible();
  await starsOnMap("1 of 3 stars");

  await playCafe(page, false);
  await expect(page.getByText("3 of 3 stars · New best score")).toBeVisible();

  await playCafe(page, true);
  await expect(page.getByText("1 of 3 stars · Your best is 3")).toBeVisible();
  await starsOnMap("3 of 3 stars");

  await selected.locator("[data-level-overview]").click();
  await expect(page).toHaveURL(/\/learn\/level\/u1-l01$/);
  await expect(page.getByRole("region", { name: "Your result" })).toContainText("3 of 3 stars");
  await expect(page.getByText("Playing again keeps your chapter progress and your best score.")).toBeVisible();
  await expectPhoneLayout(page);
  await page.getByRole("link", { name: "Play again" }).click();
  await expect(page).toHaveURL(/\/learn\/u1-l01$/);
  await page.getByRole("link", { name: "Back to level overview" }).click();
  await page.getByRole("link", { name: "Back to Learn" }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await page.goto("/profile");
  await expect(page.getByText("1 of 6 stamps collected")).toHaveCount(0);
});

test("Translate waits for Enter or the button before using the provider", async ({ page }) => {
  let calls = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/translate") && request.method() === "POST") calls += 1;
  });
  await page.goto("/translate");
  await page.getByLabel("Source language").selectOption("en");
  await expect(page.getByRole("button", { name: "Who are you speaking to? Not specified" })).toBeVisible();
  const box = page.getByLabel(/Text to translate/);
  await box.pressSequentially("the ferry leaves at noon");
  await page.waitForTimeout(1500);
  expect(calls).toBe(0);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  await box.press("Enter");
  await expect.poll(() => calls).toBe(1);
  await expect(page.getByRole("alert").first()).toContainText(/isn’t configured/);
});

test("Settings switches hide the art, stop motion, and stay after a reload", async ({ page }) => {
  await page.goto("/practice");
  await expect(page.locator(".hero-art").first()).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("switch", { name: /Simplified artwork/ }).click();
  await page.getByRole("switch", { name: /Reduced motion/ }).click();
  await button(page, "Large").click();
  await page.reload();
  await expect(page.getByRole("switch", { name: /Simplified artwork/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("switch", { name: /Reduced motion/ })).toHaveAttribute("aria-checked", "true");

  await page.goto("/practice");
  await expect(page.locator(".hero-art").first()).toBeHidden();
  await page.goto("/learn");
  await expect(page.locator('[data-state="current"]')).toBeVisible();
  await expect(page.locator('[data-state="current"] .animate-gentlePulse')).toBeHidden();
  const size = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  expect(size).toBe("18px");
});

test("a locked level says what opens it, and an unknown one leads back", async ({ page }) => {
  await page.goto("/learn/level/g3");
  await expect(page.getByRole("heading", { name: /e · ê · i · y/ })).toBeVisible();
  await expect(page.getByText(/Finish lesson \d first/)).toBeVisible();
  await expect(page.locator("[data-play-level]")).toHaveCount(0);
  await page.goto("/learn/level/nope");
  await expect(page.getByText("This level isn’t on your map.")).toBeVisible();
  await page.getByRole("link", { name: "Back to journey" }).click();
  await expect(page).toHaveURL(/\/learn$/);
});

test("the recipient changes only with Apply context", async ({ page }) => {
  await page.goto("/translate");
  await page.getByLabel("Source language").selectOption("en");
  const recipient = page.getByRole("button", { name: /^Who are you speaking to/ });
  await recipient.click();
  await expect(page.getByRole("radio")).toHaveCount(9);
  await expect(page.getByRole("radio", { name: "Not specified" })).toBeChecked();
  await page.getByRole("radio", { name: "Friend" }).check();
  await page.keyboard.press("Escape");
  await expect(recipient).toHaveAttribute("data-recipient", "neutral");
  await expect(recipient).toBeFocused();
  await recipient.click();
  await expect(page.getByRole("radio", { name: "Not specified" })).toBeChecked();
  await page.getByRole("radio", { name: "Friend" }).check();
  await button(page, "Apply context").click();
  await page.reload();
  await page.getByLabel("Source language").selectOption("en");
  await expect(recipient).toHaveAttribute("data-recipient", "friend");
});

test("an unavailable translation keeps the text and can be retried", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/translate", (route) => {
    calls += 1;
    return route.fulfill({ status: 503, json: { ok: false, retryable: true, message: "Try again soon." } });
  });
  await page.goto("/translate");
  const box = page.getByLabel(/Text to translate/);
  await page.getByLabel("Source language").selectOption("en");
  await box.fill("the ferry leaves at noon");
  await button(page, "Translate").click();
  await expect(page.getByText("Translation unavailable")).toBeVisible();
  await expect(box).toHaveValue("the ferry leaves at noon");
  await button(page, "Retry translation").click();
  await expect.poll(() => calls).toBe(2);
});

test("saved words can be searched with or without accents", async ({ page }) => {
  await page.evaluate(() => {
    const word = (id: string, expression: string, meaningEn: string) => ({
      id,
      expression,
      meaningEn,
      originalSentence: "",
      sourceLessonId: "scan",
      savedAt: "2026-01-01T00:00:00.000Z",
      practiceCount: 0,
      reviewStatus: "new",
    });
    localStorage.setItem(
      "ami-lingua.vocab.v1",
      JSON.stringify([word("v1", "phở", "noodle soup"), word("v2", "chợ", "market")]),
    );
  });
  await page.goto("/vocab");
  const search = page.getByLabel("Search saved words");
  for (const [query, hit, miss] of [
    ["pho", "phở", "chợ"],
    ["chợ", "chợ", "phở"],
    ["market", "chợ", "phở"],
  ] as const) {
    await search.fill(query);
    await expect(page.getByText(hit, { exact: true })).toBeVisible();
    await expect(page.getByText(miss, { exact: true })).toHaveCount(0);
  }
  await search.fill("zzz");
  await expect(page.getByText("No saved word matches “zzz”.")).toBeVisible();
});

test("the start picked on the welcome screen decides the first lesson", async ({ page }) => {
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await button(page, "Start Family Inbox").click();
  await expect(page).toHaveURL(/\/onboarding/);
  await button(page, "Continue").click();
  await page.getByText(/Alphabet & pronunciation first/).click();
  for (let i = 0; i < 3; i++) await button(page, "Continue").click();
  await button(page, "Skip and start learning").click();
  await expect(page).toHaveURL(/\/family-inbox\/m\/dinner-ma$/);
});
