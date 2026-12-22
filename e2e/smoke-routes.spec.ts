import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

const ROUTES: { path: string; expectText: RegExp }[] = [
  { path: "/", expectText: /ẤMi Viet|Continue Learning|Learn/i },
  { path: "/learn", expectText: /Learn|Unit|Continue/i },
  { path: "/learn/u1-l01", expectText: /Say hello at a Saigon café|Xin chào|Hear the greeting/i },
  { path: "/dau-thanh", expectText: /Dấu Thanh|tone|ngang|má/i },
  { path: "/dau-thanh/ngang", expectText: /ngang|ma|Listen|tone/i },
  { path: "/learn/u2-l01", expectText: /tone|Six|locked|Meet|ba|Sáu/i },
  { path: "/practice", expectText: /Practice|Hear|Speak|Review|Typing/i },
  { path: "/keyboard", expectText: /Type in Vietnamese|Set up Vietnamese typing/i },
  { path: "/keyboard/telex", expectText: /Learn Vietnamese Typing|Special letters/i },
  { path: "/profile", expectText: /Profile|Progress|Streak/i },
  { path: "/danh-van", expectText: /Đánh Vần/i },
  { path: "/hear-write", expectText: /Hear|Write|vần|combo/i },
  { path: "/progress", expectText: /progress|star|practice|Profile/i },
  { path: "/settings", expectText: /Settings|Large text|Sound effects/i },
  { path: "/sing", expectText: /Sing|karaoke|song/i },
  { path: "/studio/a/hear", expectText: /Hear|Listen|a/i },
  { path: "/alphabet", expectText: /Bảng chữ cái|Alphabet|Start Alphabet|29-letter/i },
  { path: "/alphabet/chart", expectText: /29 letters|Letter name|Đánh vần/i },
  { path: "/alphabet/g/g1", expectText: /a · b · m · o|Hear a|Group 1/i },
  { path: "/alphabet/placement", expectText: /Check what you know|Written \+ listening|no mic/i },
  { path: "/family-inbox", expectText: /Family Inbox|Tin nhắn gia đình|Try a family message/i },
  {
    path: "/family-inbox/m/dinner-ma",
    expectText: /Dinner with Má|Con ăn cơm chưa|Play voice note/i,
  },
  { path: "/review/alphabet-audio", expectText: /Alphabet audio review|Pending Nicola|ElevenLabs|Enabled/i },
  { path: "/review/vocab-audio", expectText: /Vocabulary audio review|Enabled for learners|First-pack|Pending Nicola/i },
  { path: "/vocab", expectText: /vocab|word|review/i },
  { path: "/translate", expectText: /Quick Translator|Translate Vietnamese and English/i },
];

test.describe("Smoke — interactive routes load", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  for (const route of ROUTES) {
    test(`GET ${route.path}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      const res = await page.goto(route.path);
      expect(res?.ok() || res?.status() === 304).toBeTruthy();
      await expect(page.getByText(route.expectText).first()).toBeVisible({ timeout: 15_000 });
      expect(errors.filter((e) => !/ResizeObserver|hydration/i.test(e))).toEqual([]);
    });
  }
});
