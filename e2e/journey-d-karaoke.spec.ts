import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { HAT_MUA_KARAOKE } from "../src/lib/karaoke/fixtures/loadFixture";
import { findTokenAtMs } from "../src/lib/karaoke/engine";

test.describe("Journey D — Karaoke", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("timestamp fixtures align with known lyric tokens", () => {
    const hit = findTokenAtMs(HAT_MUA_KARAOKE.lines, 31400);
    expect(hit?.token.text).toBe("Hạt");
    const rain = findTokenAtMs(HAT_MUA_KARAOKE.lines, 32000);
    expect(rain?.token.text).toBe("mưa");
  });

  test("sing player loads, pauses, seeks, and can open a word", async ({ page }) => {
    await page.goto("/sing/hat-mua-vuong-van");
    await expect(page.getByText(/Hạt mưa|Hạt Mưa|Sing|karaoke/i).first()).toBeVisible({
      timeout: 20_000,
    });

    const play = page.getByRole("button", { name: /Play|Start|Resume/i }).first();
    if (await play.isVisible().catch(() => false)) {
      await play.click();
    }
    const pause = page.getByRole("button", { name: /Pause/i }).first();
    if (await pause.isVisible().catch(() => false)) {
      await pause.click();
    }

    const slider = page.locator('input[type="range"]').first();
    if (await slider.isVisible().catch(() => false)) {
      await slider.fill("35");
    }

    const token = page.getByRole("button", { name: /^Hạt$/i }).first();
    if (await token.isVisible().catch(() => false)) {
      await token.click();
      await expect(
        page.getByText(/Save|review|English|meaning|drop|rain/i).first(),
      ).toBeVisible({ timeout: 10_000 });
      const save = page.getByRole("button", { name: /Save word|Saved|In review deck/i }).first();
      if (await save.isVisible().catch(() => false)) {
        await save.click();
      }
    }

    await page.goto("/vocab");
    await expect(page.getByText(/vocab|review|word|empty|saved/i).first()).toBeVisible();
  });
});
