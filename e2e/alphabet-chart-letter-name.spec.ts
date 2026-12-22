import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

test.describe("Alphabet chart letter names", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
    await page.addInitScript(() => {
      const spoken: string[] = [];
      (window as unknown as { __spokenLetterNames: string[] }).__spokenLetterNames = spoken;
      const synth = window.speechSynthesis;
      const originalSpeak = synth.speak.bind(synth);
      synth.speak = (utter: SpeechSynthesisUtterance) => {
        spoken.push(utter.text);
        originalSpeak(utter);
      };
    });
  });

  test("tapping a letter speaks its name and Listen still plays the letter sound", async ({
    page,
  }) => {
    const soundRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/audio/vi/alphabet/")) soundRequests.push(request.url());
    });

    await page.goto("/alphabet/chart");
    await expect(page.getByRole("heading", { name: "29 letters" })).toBeVisible();
    await expect(page.getByText(/Tap a letter to hear its name/i)).toBeVisible();

    await page.getByRole("option", { name: /^L/ }).click();
    await expect(page.getByText("e-lờ").first()).toBeVisible();
    await expect
      .poll(async () => page.evaluate(() => (window as unknown as { __spokenLetterNames: string[] }).__spokenLetterNames))
      .toContain("e-lờ");
    expect(soundRequests.some((url) => url.includes("alphabet_14_l"))).toBe(false);

    await page.getByRole("option", { name: /^B/ }).click();
    await expect
      .poll(async () => page.evaluate(() => (window as unknown as { __spokenLetterNames: string[] }).__spokenLetterNames))
      .toContain("bê");

    await page.getByRole("button", { name: "Listen", exact: true }).click();
    await expect
      .poll(() => soundRequests.some((url) => url.includes("alphabet_04_b")))
      .toBe(true);
    await expect(page.getByText("Letter sound", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Listen", exact: true })).toBeVisible();
  });
});
