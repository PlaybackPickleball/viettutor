import { expect, test, type Page } from "@playwright/test";
import { clearAmiStorage, emptyPathProgress, mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { expectPhoneLayout } from "./helpers/layout";

const PHONE = { width: 390, height: 844 };
const TABS = [
  { name: "Home", path: "/" },
  { name: "Learn", path: "/learn" },
  { name: "Practice", path: "/practice" },
  { name: "Translate", path: "/translate" },
  { name: "Karaoke", path: "/sing" },
];

const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const homePrimary = (page: Page) => page.locator("[data-home-primary]");

async function store(page: Page, values: Record<string, unknown>) {
  await page.evaluate((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
  }, values);
}

const read = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);

/** Every way the app can make sound fails: recorded files, the voice service, and the device voice. */
async function breakAudio(page: Page) {
  await page.route("**/audio/**", (route) => route.abort());
  await page.addInitScript(() => {
    const synth = {
      speaking: false,
      pending: false,
      paused: false,
      onvoiceschanged: null,
      getVoices: () => [],
      cancel: () => undefined,
      pause: () => undefined,
      resume: () => undefined,
      speak: (utter: SpeechSynthesisUtterance) => {
        queueMicrotask(() => utter.onerror?.(new Event("error") as SpeechSynthesisErrorEvent));
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => synth });
  });
}

const dueSkill = {
  exposures: 1,
  correct: 0,
  incorrect: 1,
  level: "learning",
  nextReviewAt: "2026-01-01",
  lastSeenAt: "2026-01-01T00:00:00.000Z",
};
const savedWord = (id: string, expression: string, meaningEn: string) => ({
  id,
  expression,
  meaningEn,
  originalSentence: "",
  sourceLessonId: "scan",
  savedAt: "2026-01-01T00:00:00.000Z",
  practiceCount: 0,
  reviewStatus: "new",
  due: "2026-01-02",
});

const song = {
  id: "my-ux1",
  title: "Về nha",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  audioFileName: null,
  audioMime: null,
  durationSec: 0,
  byteSize: 0,
  permissionAck: true,
  hasTiming: true,
  lines: [
    {
      id: "l0",
      textVi: "Bây giờ mình về nha",
      textEn: "I'm going home now, okay?",
      translationSource: "machine",
      start: 0,
      end: 3,
      wordGlosses: ["now", "now", "I", "return", "dental"],
    },
  ],
};

test.beforeEach(async ({ page }) => {
  await mockPaidServices(page);
});

for (const width of [375, 390]) {
  test(`all five tabs fit and work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await seedVietnameseLearner(page);
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link")).toHaveCount(5);
    for (const { name, path } of TABS) {
      await tab(page, name).click();
      await expect(page).toHaveURL(new RegExp(`${path === "/" ? ":\\d+/" : path}$`));
      await expect(page.getByRole("heading", { level: 1, name: new RegExp(`^${name}`) })).toBeVisible();
      await expect(tab(page, name)).toHaveAttribute("aria-current", "page");
      await expect(page.locator('nav[aria-label="Primary"] [aria-current="page"]')).toHaveCount(1);
      await expect(page.getByRole("link", { name: "Passport and settings" })).toBeVisible();
      await expectPhoneLayout(page);
    }
  });

  test(`lesson screens keep every control reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await seedVietnameseLearner(page);
    await store(page, {
      "ami-lingua.journey.v1": {
        version: 1,
        completedIds: ["u1-l01"],
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    });
    for (const path of [
      "/alphabet",
      "/alphabet/g/g1",
      "/alphabet/chart",
      "/learn/u1-l01",
      "/learn/u1-l02",
      "/danh-van/path/w0-l01",
      "/dau-thanh",
      "/vocab/pack/u4-l01",
      "/sentences/s-l01",
      "/family-inbox/m/dinner-ma",
      "/hear-write",
      "/sing/hat-mua-vuong-van",
      "/profile",
      "/settings",
      "/settings/privacy",
      "/learn/level/g1",
      "/family-inbox",
      "/alphabet/placement",
      "/vocab",
    ]) {
      await test.step(path, async () => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.waitForTimeout(700);
        await expectPhoneLayout(page);
      });
    }
  });
}

test.describe("on a phone", () => {
  test.use({ viewport: PHONE });

  test("a first-time beginner starts with the alphabet and keeps that path", async ({ page }) => {
    await clearAmiStorage(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Start with Alphabet" }).click();
    await expect(page).toHaveURL(/\/onboarding/);
    await button(page, "Continue").click();
    await page.getByText(/Alphabet & pronunciation first/i).click();
    for (let i = 0; i < 3; i++) await button(page, "Continue").click();
    await page.getByRole("button", { name: /Skip and start learning/ }).click();
    await expect(page).toHaveURL(/\/alphabet\/g\/g1/);

    await page.goto("/");
    await expect(homePrimary(page)).toHaveCount(1);
    await expect(homePrimary(page)).toHaveAttribute("href", "/alphabet/g/g1");
    await expect(page.getByText(/Step 1 of 8 · about \d+ min left/)).toBeVisible();

    // Using another feature does not change the chosen path.
    await page.goto("/family-inbox/m/dinner-ma");
    await expect(button(page, "Listen first")).toBeVisible();
    await page.goto("/");
    await expect(homePrimary(page)).toHaveAttribute("href", "/alphabet/g/g1");
  });

  test("a heritage learner starts with the Family Inbox and keeps that path", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/");
    await page.getByRole("button", { name: /I understand some Vietnamese/ }).click();
    await expect(homePrimary(page)).toHaveAttribute("href", /\/family-inbox\/m\/dinner-ma/);
    await page.goto("/alphabet/g/g1");
    await expect(button(page, "Listen first")).toBeVisible();
    await page.goto("/");
    await page.reload();
    await expect(homePrimary(page)).toHaveAttribute("href", /\/family-inbox\/m\/dinner-ma/);
  });

  test("stopping at Alphabet step 3, using Translate, and coming back", async ({ page }) => {
    await seedVietnameseLearner(page);
    await page.goto("/");
    await page.getByRole("button", { name: /I’m brand new/ }).click();
    await homePrimary(page).click();
    await button(page, "Listen first").click();
    await button(page, "Continue").click();
    await page.getByRole("button", { name: "a", exact: true }).click();
    await button(page, "Next").click();
    await expect(page.getByText(/^Step 3 of 8/)).toBeVisible();

    // A lesson fills the screen, so the way out is Back.
    await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
    await page.getByRole("link", { name: "Back to Alphabet" }).click();
    await tab(page, "Translate").click();
    const box = page.getByLabel(/Text to translate/i);
    await box.fill("quà");
    await button(page, "Translate").click();
    await expect(page.getByLabel(/Translation result/i)).toContainText(/gift|present/i);

    await tab(page, "Home").click();
    await expect(homePrimary(page)).toHaveText("Continue");
    await expect(page.getByText(/^Step 3 of 8 · about \d+ min left/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/^Step 3 of 8/)).toBeVisible();
    await homePrimary(page).click();
    await expect(page.getByText(/^Step 3 of 8/)).toBeVisible();

    // Leaving the lesson goes to its parent, not wherever the learner was before.
    await page.getByRole("link", { name: "Back to Alphabet" }).click();
    await expect(page).toHaveURL(/\/alphabet$/);

    await page.goto("/translate");
    await expect(page.getByLabel(/Recent translations/i)).toContainText("quà");
  });

  test("a five-item review shows each due item once and then offers what’s next", async ({ page }) => {
    await seedVietnameseLearner(page);
    await store(page, {
      "ami-lingua.phonics-path.v1": {
        ...emptyPathProgress(),
        skills: { "letter-a": dueSkill, "letter-b": dueSkill },
      },
      "ami-lingua.vocab.v1": [
        savedWord("v1", "cà phê", "coffee"),
        savedWord("v2", "nước mắm", "fish sauce"),
        savedWord("v3", "chợ", "market"),
      ],
      "ami-lingua.resume.v1": { version: 1, chosenTrack: "alphabet", updatedAt: "2026-01-01T00:00:00.000Z" },
    });

    await page.goto("/practice");
    await expect(page.getByText("5 items ready to review.")).toBeVisible();
    await page.goto("/profile");
    await expect(page.getByText("5 items ready")).toBeVisible();
    await page.goto("/");
    await page.getByRole("link", { name: "Review 5 items" }).click();

    const seen: string[] = [];
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`Item ${i} of 5`, { exact: true })).toBeVisible();
      seen.push(await page.locator("section.ami-card p[lang=vi]").first().innerText());
      // Leaving in the middle keeps the same place and the same total.
      if (i === 3) {
        await page.reload();
        await expect(page.getByText("Item 3 of 5", { exact: true })).toBeVisible();
      }
      await button(page, "Show meaning").click();
      await button(page, i === 2 ? "Again" : "I remember").click();
    }
    expect([...seen].sort()).toEqual(["a", "b", "cà phê", "chợ", "nước mắm"].sort());

    await expect(page.getByRole("heading", { name: "Review complete" })).toBeVisible();
    await expect(page.getByRole("region", { name: "This review" })).toContainText("5 of 5");
    await expect(page.getByRole("link", { name: /^Next: / })).toHaveAttribute("href", "/alphabet/g/g1");
    await page.goto("/");
    await expect(page.getByText("Nothing to review right now.")).toBeVisible();
  });

  test("when audio fails the learner can retry or go on, and nothing counts as heard", async ({ page }) => {
    await breakAudio(page);
    await seedVietnameseLearner(page);
    await store(page, {
      "ami-lingua.journey.v1": {
        version: 1,
        completedIds: ["u1-l01"],
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    });
    for (const path of [
      "/learn/u1-l02",
      "/alphabet/g/g1",
      "/family-inbox/m/dinner-ma",
      "/danh-van/path/w0-l01",
    ]) {
      await test.step(path, async () => {
        await page.goto(path);
        await button(page, "Listen first").click();
        await expect(page.getByText("The audio didn’t play.")).toBeVisible();
        await button(page, "Retry").click();
        await expect(page.getByText("The audio didn’t play.")).toBeVisible();
        await expect(button(page, "Continue")).toHaveCount(0);
        await button(page, "Continue without audio").click();
        await expect(page.getByText(/^Step 2 of/)).toBeVisible();
      });
    }
    expect((await read(page, "ami-lingua.phonics-path.v1")).xp).toBe(0);
    expect((await read(page, "ami-lingua.phonics-path.v1")).skills).toEqual({});
    expect((await read(page, "ami-lingua.journey.v1")).completedIds).toEqual(["u1-l01"]);

    // With sound back, the same lesson works again.
    await page.unroute("**/audio/**");
  });

  test("Heading home is answered, saved, and still there after a reload", async ({ page }) => {
    await seedVietnameseLearner(page);
    await store(page, {
      "ami-lingua.family-inbox.v1": {
        version: 1,
        pathChoice: "heritage",
        missions: {
          "dinner-ma": {
            completed: true,
            step: "done",
            transferDone: false,
            completedAt: "2026-01-01T00:00:00.000Z",
            reviewDueDate: null,
            reviewedAt: null,
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        },
        lastMissionId: "dinner-ma",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    });
    await page.goto("/family-inbox/m/heading-home");
    await expect(page.getByRole("heading", { level: 1, name: /Heading home/ })).toBeVisible();
    await button(page, "Listen first").click();
    await button(page, "Continue").click();
    await button(page, "What time you are coming home").click();
    await button(page, "Next").click();
    await expect(page.getByText("falling tone mark")).toHaveCount(0);
    await button(page, "huyền tone on ê").click();
    await button(page, "Build a reply").click();
    for (const tile of ["Dạ,", "con", "về", "lúc", "sáu", "giờ."]) await button(page, tile).click();
    await button(page, "Send practice reply").click();
    await expect(page.getByText("Má: “Oke, Má chờ con.”")).toBeVisible();
    await button(page, "Finish").click();
    await expect(page.getByRole("heading", { name: "Message answered" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Message answered" })).toBeVisible();
    await page.goto("/family-inbox");
    await expect(page.getByText(/^2 of 3 messages answered/)).toBeVisible();
  });

  test("an imported song explains nha in context and remembers its translation switches", async ({
    page,
  }) => {
    await seedVietnameseLearner(page);
    await store(page, { "ami-lingua.my-karaoke.v1": { [song.id]: song } });
    await page.goto("/sing");
    await page.getByRole("link", { name: /Về nha/ }).click();
    const english = page.getByText("I'm going home now, okay?");
    await expect(english.first()).toBeVisible();
    await expect(page.getByText(/dental/i)).toHaveCount(0);

    await button(page, "Hear nha").click();
    const about = page.getByRole("dialog", { name: "About nha" });
    await expect(about).toContainText(/friendly/i);
    const card = await about.boundingBox();
    expect(card!.y).toBeGreaterThanOrEqual(0);
    expect(card!.y + card!.height).toBeLessThanOrEqual(PHONE.height);
    await expect(about).toContainText("Machine translated");
    await expect(about).toContainText("The song’s melody can sound different.");
    await about.getByRole("button", { name: "Close" }).click();

    const words = page.getByLabel("Word meanings");
    const line = page.getByLabel("Full line in English");
    await expect(page.getByText("now", { exact: true }).first()).toBeVisible();
    await words.uncheck();
    await expect(page.getByText("now", { exact: true })).toHaveCount(0);
    await line.uncheck();
    await expect(english).toHaveCount(0);

    await page.reload();
    await expect(words).not.toBeChecked();
    await expect(line).not.toBeChecked();
    await line.check();
    await expect(english.first()).toBeVisible();
  });
});
