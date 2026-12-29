import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

const LETTERS = [
  "a",
  "ă",
  "â",
  "b",
  "c",
  "d",
  "đ",
  "e",
  "ê",
  "g",
  "h",
  "i",
  "k",
  "l",
  "m",
  "n",
  "o",
  "ô",
  "ơ",
  "p",
  "q",
  "r",
  "s",
  "t",
  "u",
  "ư",
  "v",
  "x",
  "y",
];

test.describe("Alphabet chart đánh vần audio", () => {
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

  test("each of the 29 cards shows name and spelling sound; taps play đánh vần", async ({
    page,
  }) => {
    const audioRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/audio/vi/")) audioRequests.push(request.url());
    });

    await page.goto("/alphabet/chart");
    await expect(page.getByRole("heading", { name: "29 letters" })).toBeVisible();
    await expect(page.getByRole("listbox", { name: "Vietnamese alphabet" })).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(29);
    await expect(page.getByText(/Tap a letter to hear its đánh vần sound/)).toBeVisible();
    await expect(page.getByText(/hear its name/)).toHaveCount(0);

    await expect(page.getByText("Letter name", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Đánh vần", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("option", { name: /letter name bê, đánh vần bờ/ })).toBeVisible();
    await expect(page.getByRole("option", { name: /letter name e-lờ, đánh vần lờ/ })).toBeVisible();

    for (const letter of LETTERS) {
      const upper = letter.toLocaleUpperCase("vi");
      await page.getByRole("option", { name: new RegExp(`^${upper} `) }).click();
      await expect(page.getByRole("button", { name: /^Play letter name/ })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^Play letter sound/ })).toBeVisible();
    }

    await page.getByRole("option", { name: /^B / }).click();
    const card = page.locator(".ami-card").filter({ has: page.getByRole("button", { name: /^Play letter sound/ }) });
    await expect(card.getByText("bê", { exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: "Play letter sound bờ" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play the blend bá" })).toContainText("bờ + a + ba + sắc → bá");
    await expect(page.getByText("Blend · paternal aunt (regional)")).toBeVisible();

    await expect
      .poll(async () =>
        page.evaluate(() => (window as unknown as { __spokenLetterNames: string[] }).__spokenLetterNames),
      )
      .toContain("bờ");
    expect(audioRequests.some((url) => url.includes("/audio/vi/alphabet/"))).toBe(false);

    await page.evaluate(() => {
      (window as unknown as { __spokenLetterNames: string[] }).__spokenLetterNames.length = 0;
    });
    await page.getByRole("button", { name: "Play letter sound bờ" }).click();
    await expect
      .poll(async () =>
        page.evaluate(() => (window as unknown as { __spokenLetterNames: string[] }).__spokenLetterNames),
      )
      .toContain("bờ");
    expect(audioRequests.some((url) => url.includes("/audio/vi/alphabet/"))).toBe(false);

    await page.getByRole("option", { name: /^C / }).click();
    await expect(page.getByText(/cờ \+ a \+ ca \+ sắc → cá/)).toBeVisible();
    await page.getByRole("option", { name: /^G / }).click();
    await expect(page.getByText(/gờ \+ a \+ ga \+ huyền → gà/)).toBeVisible();
  });

  test("the first lesson still plays the letter name and blends ba", async ({ page }) => {
    await page.goto("/alphabet/g/g1");
    await expect(page.getByRole("button", { name: "Play letter name a" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play the blend ba" })).toContainText("bờ + a → ba");
  });

  test("optional practice keeps alphabet progress and can be finished on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem(
        "ami-lingua.alphabet-foundations.v1",
        JSON.stringify({
          version: 1,
          groups: { g1: { completed: true, stepIndex: 8, missedIds: [], spokenStepIds: [], skippedSpeakIds: [], updatedAt: "2026-01-01T00:00:00.000Z" } },
          placement: null,
          lastGroupId: "g1",
          lastStepIndex: 8,
          chartOpenedAt: null,
          updatedAt: "2026-01-01T00:00:00.000Z",
        }),
      );
    });

    await page.goto("/alphabet");
    await expect(page.getByRole("link", { name: "See all 29 letters" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ready to blend? Start Đánh Vần" })).toBeVisible();
    await page.goto("/alphabet/practice/g1");
    await expect(page.getByRole("heading", { name: "Name or sound?" })).toBeVisible();

    for (let i = 0; i < 8; i += 1) {
      const card = page.locator("section.ami-card");
      const kind = await card.getAttribute("data-kind");
      if (!kind) break;
      if (kind === "type") {
        const answer = await card.getAttribute("data-answer");
        expect(answer).toBeTruthy();
        await page.getByLabel("Type the word").fill(answer ?? "");
        await page.getByRole("button", { name: "Check" }).click();
      } else {
        const correct = await card.getAttribute("data-correct");
        expect(correct).toBeTruthy();
        const wrong = card.locator("button.font-display").filter({ hasNotText: correct ?? "" }).first();
        if (await wrong.count()) {
          await wrong.click();
          await expect(page.getByRole("status")).toBeVisible();
        }
        await card.locator("button.font-display", { hasText: new RegExp(`^${correct}$`) }).click();
      }
      await page.getByRole("button", { name: "Next", exact: true }).click();
      if (await page.getByRole("heading", { name: "Practice saved" }).isVisible()) break;
    }

    await expect(page.getByRole("heading", { name: "Practice saved" })).toBeVisible();
    const foundations = await page.evaluate(() => localStorage.getItem("ami-lingua.alphabet-foundations.v1"));
    expect(foundations).toContain('"completed":true');
    const practice = await page.evaluate(() => localStorage.getItem("ami-lingua.alphabet-name-sound.v1"));
    expect(practice).toContain("g1");
  });
});
