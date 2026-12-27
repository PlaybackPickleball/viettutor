import { expect, test, type Page } from "@playwright/test";
import { mockPaidServices, returningPathProgress, seedVietnameseLearner } from "./fixtures/seed";
import { expectPhoneLayout } from "./helpers/layout";
import { completePathLesson } from "./helpers/pathLesson";

const now = new Date().toISOString();
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const pad = (n: number) => String(n).padStart(2, "0");
const PATH_IDS = [
  ...range(5).map((n) => `w0-l${pad(n)}`),
  ...range(12).flatMap((w) => range(12).map((n) => `w${w}-l${pad(n)}`)),
];
const TONES = ["ngang", "sac", "huyen", "hoi", "nga", "nang"];

async function store(page: Page, values: Record<string, unknown>) {
  await page.evaluate((entries) => {
    for (const [key, value] of Object.entries(entries))
      localStorage.setItem(`ami-lingua.${key}`, JSON.stringify(value));
  }, values);
}
const track = (chosenTrack: string) => ({ "resume.v1": { version: 1, chosenTrack, updatedAt: now } });
const alphabet = (done: number, extra: object = {}) => ({
  "alphabet-foundations.v1": {
    version: 1,
    groups: {
      ...Object.fromEntries(
        range(done).map((n) => [`g${n}`, { completed: true, stepIndex: 0, updatedAt: now }]),
      ),
      ...extra,
    },
    updatedAt: now,
  },
});
const path = (ids: string[]) => ({
  "phonics-path.v1": {
    ...returningPathProgress(),
    lessons: Object.fromEntries(
      ids.map((id) => [id, { completed: true, stars: 2, attempts: 1, xpEarned: 10 }]),
    ),
  },
});
const tones = (ids: string[]) => ({
  "tones.v1": {
    version: 1,
    lessons: Object.fromEntries(ids.map((id) => [id, { completed: true, mastered: true, bestQuizRatio: 1 }])),
  },
});

const chapter = (page: Page, id: string) => page.locator(`[data-chapter="${id}"]`);
const point = (page: Page, id: string) => page.locator(`[data-checkpoint="${id}"]`);
const current = (page: Page) => page.locator('[data-state="current"]');
const show = (page: Page, id: string) =>
  chapter(page, id)
    .getByRole("button", { name: /^Show \d+ lessons/ })
    .click();

async function expandAll(page: Page) {
  const closed = page.locator('[data-chapter] button[aria-expanded="false"]');
  while ((await closed.count()) > 0) await closed.first().click();
}
const checkpoints = (page: Page) =>
  page.locator("[data-checkpoint]").evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute("data-checkpoint")!,
      state: el.getAttribute("data-state")!,
      href: el.getAttribute("href"),
    })),
  );

test.describe("Learn adventure map", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await seedVietnameseLearner(page);
  });

  test("a new learner lands on the first lesson and opens it", async ({ page }) => {
    await page.goto("/learn");
    await expect(page.locator("[data-chapter]")).toHaveCount(6);
    await expect(current(page)).toHaveCount(1);
    await expect(current(page)).toBeInViewport({ ratio: 1 });
    await expect(current(page)).toContainText("Start here");
    await expect(chapter(page, "home")).toContainText("0 of 7 lessons completed · 7 remaining");
    await current(page).click();
    await expect(page).toHaveURL(/\/alphabet\/g\/g1$/);
    await expect(page.getByRole("heading", { name: /a · b · m · o/i })).toBeVisible();
  });

  test("a returning learner sees the exact lesson Home continues, centered", async ({ page }) => {
    await store(page, { ...alphabet(7), ...path(PATH_IDS.slice(0, 20)), ...track("danh_van") });
    await page.goto("/");
    const home = await page.locator("[data-home-primary]").getAttribute("href");
    expect(home).toBe("/danh-van/path/w2-l04");
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Learn" }).click();
    await expect(current(page)).toHaveAttribute("href", home!);
    await page.reload();
    await expect(current(page)).toHaveAttribute("href", home!);
    await expect
      .poll(async () => {
        const box = (await current(page).boundingBox())!;
        const bar = (await page.getByRole("navigation", { name: "Primary" }).boundingBox())!;
        return Math.abs(box.y + box.height / 2 - bar.y / 2);
      })
      .toBeLessThan(80);
  });

  test("finishing a lesson moves the map at once and after a reload; finished lessons reopen", async ({
    page,
  }) => {
    await store(page, { ...path(["w0-l01"]), ...track("danh_van") });
    await page.goto("/learn");
    await expect(chapter(page, "market")).toContainText("1 of 149 lessons completed · 148 remaining");
    await point(page, "w0-l02").click();
    await completePathLesson(page);
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Learn" }).click();
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(chapter(page, "market")).toContainText("2 of 149 lessons completed · 147 remaining");
      await expect(point(page, "w0-l02")).toHaveAttribute("data-state", "completed");
      await expect(point(page, "w0-l03")).toHaveAttribute("data-state", "current");
    }
    await point(page, "w0-l01").click();
    await expect(page).toHaveURL(/\/danh-van\/path\/w0-l01$/);
    await page.goto("/learn");
    await expect(point(page, "w0-l01")).toHaveAttribute("data-state", "completed");
    await expect(chapter(page, "market")).toContainText("2 of 149");
  });

  test("the last lesson earns one stamp, which stays in the Profile passport", async ({ page }) => {
    await store(page, {
      ...alphabet(6, { g7: { completed: false, stepIndex: 5, updatedAt: now } }),
      ...track("alphabet"),
    });
    await page.goto("/learn");
    await expect(page.locator("[data-stamp-earned]")).toHaveCount(0);
    await expect(point(page, "g7")).toContainText("Continue · Step 6 of 6");
    await point(page, "g7").click();
    await page.getByRole("button", { name: "qua", exact: true }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.locator("[data-stamp-earned]")).toContainText("Vietnamese Home stamp collected");
    await page.goto("/learn");
    await expect(chapter(page, "home")).toContainText("All 7 lessons completed");
    await expect(page.locator("[data-stamp-earned]")).toHaveCount(0);
    await expect(current(page)).toHaveAttribute("data-checkpoint", "tones-intro");
    await page.goto("/profile");
    await page.getByText("Journey passport").click();
    await expect(page.getByText("1 of 6 stamps collected")).toBeVisible();
  });

  test("the Tone check opens only after all six tones are learned", async ({ page }) => {
    await store(page, tones(TONES.slice(0, 5)));
    await page.goto("/learn");
    await show(page, "lotus");
    await expect(point(page, "u2-l08")).toHaveAttribute("data-state", "locked");
    await expect(point(page, "u2-l08")).toContainText("Learn all six tones first");
    await store(page, tones(TONES));
    await page.reload();
    await show(page, "lotus");
    await expect(point(page, "u2-l08")).toHaveAttribute("data-state", "available");
    await point(page, "u2-l08").click();
    await expect(page).toHaveURL(/\/dau-thanh\/mastery$/);
  });

  test("locked and coming-soon content differ in words and cannot be opened", async ({ page }) => {
    await page.goto("/learn");
    await show(page, "saigon");
    await expect(point(page, "u1-l02")).toContainText("Finish lesson 1 first");
    await expect(point(page, "u6")).toContainText("Coming soon");
    await expect(point(page, "u6")).not.toContainText("Finish");
    for (const id of ["u1-l02", "u6"]) {
      expect(await point(page, id).evaluate((el) => el.tagName)).toBe("DIV");
    }
  });

  test("every lesson is on the map and in the list, and every open one has a working page", async ({
    page,
  }) => {
    test.slow();
    await store(page, {
      ...alphabet(7),
      ...path(PATH_IDS),
      ...tones(TONES),
      "journey.v1": { version: 1, completedIds: range(8).map((n) => `u1-l0${n}`), updatedAt: now },
      "vocab-pack.v1": { version: 1, completedLessonIds: range(16).map((n) => `u4-l${pad(n)}`), words: {} },
      "essential-sentences.v1": { version: 1, completedLessonIds: range(5).map((n) => `s-l0${n}`) },
    });
    await page.goto("/learn");
    await page.getByRole("button", { name: "Close" }).click();
    await expandAll(page);
    const onMap = await checkpoints(page);
    await page.getByRole("button", { name: "List", exact: true }).click();
    await expandAll(page);
    expect(await checkpoints(page)).toEqual(onMap);
    expect(onMap.filter((c) => c.state !== "coming_soon")).toHaveLength(198);
    expect(onMap.filter((c) => !c.href).map((c) => c.id)).toEqual(["u6", "u8"]);
    const failed: string[] = [];
    for (const { href } of onMap) {
      if (href && !(await page.request.get(href)).ok()) failed.push(href);
    }
    expect(failed).toEqual([]);
    await page.reload();
    await expect(page.getByRole("button", { name: "List", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("Family Inbox stays open beside the map", async ({ page }) => {
    await page.goto("/learn");
    await page.getByRole("link", { name: /Family Inbox/ }).click();
    await expect(page).toHaveURL(/\/family-inbox$/);
  });

  test("reduced motion shows no pulse or petals", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await store(page, alphabet(7));
    await page.goto("/learn");
    await expect(page.locator("[data-stamp-earned]")).toBeVisible();
    await expect(page.locator('[data-state="current"] .animate-gentlePulse')).toBeHidden();
    await expect(page.locator(".animate-petal").first()).toBeHidden();
  });

  for (const width of [375, 390, 1280]) {
    test(`fits a ${width}px screen in both views`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 375 ? 667 : 844 });
      await store(page, alphabet(4));
      await page.goto("/learn");
      await expandAll(page);
      await expectPhoneLayout(page);
      // No label may run past its row or cover a neighbour's.
      const clipped = await page.locator("[data-checkpoint]").evaluateAll((els) =>
        els.flatMap((el) => {
          const label = el.lastElementChild!.getBoundingClientRect();
          const row = el.parentElement!.getBoundingClientRect();
          const bad = label.height > row.height || label.right > innerWidth || label.left < 0;
          return bad ? [el.textContent] : [];
        }),
      );
      expect(clipped).toEqual([]);
      await page.getByRole("button", { name: "List", exact: true }).click();
      await expectPhoneLayout(page);
    });
  }
});
