import { expect, test, type Page } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";
import { expectPhoneLayout } from "./helpers/layout";
import { installFakeCall, mockTutorApi, sentTypes } from "./helpers/liveTutor";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const notice = (page: Page, code: string) => page.locator(`[data-tutor-notice="${code}"]`);
const mood = (page: Page) => page.locator(".tutor-portrait");
const emit = (page: Page, e: Record<string, unknown>) => page.evaluate((ev) => window.fakeTutor.emit(ev), e);

async function phoneCheck(page: Page, primaries = 1) {
  await expect(page.locator(".teacher-btn-primary:visible")).toHaveCount(primaries);
  const size = page.viewportSize()!;
  for (const width of [375, 390]) {
    await page.setViewportSize({ width, height: 812 });
    await expectPhoneLayout(page);
  }
  await page.setViewportSize(size);
}

async function holdSetup(page: Page, extra: Record<string, string> = {}) {
  await page.evaluate(
    (more) =>
      sessionStorage.setItem(
        "ami-lingua.live-tutor-setup.v1",
        JSON.stringify({
          tutor: "female",
          level: "heritage",
          correction: "balanced",
          scenario: "cafe",
          mode: "hands_free",
          role: "chi",
          ...more,
        }),
      ),
    extra,
  );
  await page.goto("/practice/tutor/live");
  await expect(button(page, "Start conversation")).toBeEnabled();
}

async function expectReleased(page: Page) {
  const state = await page.evaluate(() => ({
    live: window.fakeTutor.tracks.filter((t) => !t.stopped).length,
    open: window.fakeTutor.peers - window.fakeTutor.closed,
  }));
  expect(state).toEqual({ live: 0, open: 0 });
}

test.beforeEach(async ({ page }) => {
  await mockPaidServices(page);
  await seedVietnameseLearner(page);
});

test("the tutor stays off by default and refuses anonymous calls", async ({ page, request }) => {
  await installFakeCall(page);
  const res = await request.post("/api/live-tutor/session", {
    headers: { "sec-fetch-site": "same-origin" },
    data: { setup: {}, sdp: "v=0\nm=audio", consent: true },
  });
  expect(res.status()).toBe(503);
  await page.goto("/practice/tutor");
  await expect(notice(page, "disabled")).toBeVisible();
  await phoneCheck(page);
  expect(await page.evaluate(() => window.fakeTutor.micRequests)).toBe(0);
});

test("a learner sets up, talks, saves a word and leaves no stars", async ({ page }) => {
  await installFakeCall(page);
  const api = await mockTutorApi(page, { authorized: false });
  await page.goto("/practice");
  await expect(page.locator('nav[aria-label="Primary"] a')).toHaveCount(5);
  await phoneCheck(page);
  await page.getByRole("link", { name: "Talk with your tutor" }).click();
  await expect(page.getByLabel("Pilot code")).toBeVisible();

  await page.getByLabel("Pilot code").fill("not-the-code-00");
  await button(page, "Unlock the tutor").click();
  await expect(page.getByText("That code didn’t work.")).toBeVisible();
  await phoneCheck(page);
  await page.getByLabel("Pilot code").fill("pilot-test-code");
  await button(page, "Unlock the tutor").click();
  await expect(page.getByText("3 min left today")).toBeVisible();

  await button(page, "Male tutor").click();
  await button(page, /^Heritage Learner/).click();
  await button(page, /^Gentle/).click();
  await phoneCheck(page);
  await page.getByRole("link", { name: "Choose a conversation" }).click();

  await expect(page).toHaveURL(/\/practice\/tutor\/scenarios$/);
  await expect(button(page, /^Lesson Practice/)).toBeDisabled();
  await phoneCheck(page, 0);
  await button(page, /^Vietnamese Café/).click();
  await expect(button(page, "Continue")).toBeDisabled();
  await page.getByLabel("Who are you talking to?").selectOption("chi");
  await phoneCheck(page);
  await button(page, "Continue").click();

  await expect(page.getByText("This is an AI voice.")).toBeVisible();
  await expect(page.locator('nav[aria-label="Primary"]')).toHaveCount(0);
  await phoneCheck(page);
  expect(await page.evaluate(() => window.fakeTutor.micRequests)).toBe(0);
  expect(api.starts).toHaveLength(0);

  await button(page, "Start conversation").click();
  const captions = page.getByRole("list", { name: "Conversation captions" });
  await expect(captions).toContainText("Chào em, em uống gì?");
  await expect(page.locator("[data-mic]")).toHaveAttribute("data-mic", "on");
  expect(api.starts[0]).toMatchObject({
    consent: true,
    setup: { tutor: "male", level: "heritage", correction: "gentle", scenario: "cafe", role: "chi", mode: "hands_free" },
  });

  await emit(page, { type: "response.created", response: { id: "x", conversation_id: "c" } });
  await expect(mood(page)).toHaveAttribute("data-mood", "thinking");
  await emit(page, { type: "output_audio_buffer.started" });
  await expect(mood(page)).toHaveAttribute("data-mood", "speaking");
  const motion = () =>
    mood(page).evaluate((el) => [
      getComputedStyle(el, "::after").animationName,
      getComputedStyle(el.querySelector("img")!).animationName,
    ]);
  expect(await motion()).toEqual(["tutor-ring", "tutor-nod"]);
  await page.evaluate(() => void (document.documentElement.dataset.motion = "reduce"));
  expect(await motion()).toEqual(["none", "none"]);
  await page.evaluate(() => void (document.documentElement.dataset.motion = ""));
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await motion()).toEqual(["none", "none"]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await emit(page, { type: "input_audio_buffer.speech_started", item_id: "q" });
  await emit(page, { type: "response.done", response: { id: "x", status: "cancelled" } });
  await expect(mood(page)).toHaveAttribute("data-mood", "listening");
  await emit(page, { type: "input_audio_buffer.speech_stopped", item_id: "q" });
  await emit(page, {
    type: "conversation.item.input_audio_transcription.completed",
    item_id: "q",
    transcript: "Cho em một cái cà phê sữa đá.",
  });
  await expect(captions).toContainText("Cho em một cái cà phê sữa đá.");
  await page.evaluate(() => window.fakeTutor.reply("Dạ, một ly cà phê sữa đá nha."));
  await expect(mood(page)).toHaveAttribute("data-mood", "idle");

  const commands = () =>
    page.evaluate(() =>
      window.fakeTutor.sent
        .filter((e) => e.type === "conversation.item.create")
        .map((e) => (e.item as { content: { text: string }[] }).content[0]!.text.split(":")[0])
        .filter((c) => c !== "GREETING"),
    );
  await button(page, "Repeat slowly").click();
  await button(page, "Help me answer").click();
  await button(page, "Show the answer").click();
  expect(await commands()).toEqual(["REPEAT_SLOWLY", "HINT", "FULL_ANSWER"]);
  await button(page, "Show translation").click();
  await expect(captions).toContainText("what would you like to drink?");
  await button(page, "Hide translation").click();
  await expect(captions).not.toContainText("what would you like to drink?");
  await button(page, "Mute").click();
  await expect(page.locator("[data-mic]")).toHaveAttribute("data-mic", "off");
  expect(await page.evaluate(() => window.fakeTutor.tracks[0]!.enabled)).toBe(false);
  await button(page, "Unmute").click();
  await expect(page.getByLabel("Conversation time")).toContainText("left");
  await phoneCheck(page);

  // A long conversation stays inside the caption box instead of pushing the controls away.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 812 });
  for (let i = 0; i < 8; i += 1) await page.evaluate((n) => window.fakeTutor.reply(`Em uống gì ${n}?`), i);
  await expect.poll(() => captions.evaluate((l) => l.scrollHeight - l.scrollTop - l.clientHeight)).toBeLessThan(2);
  expect(await captions.evaluate((l) => l.scrollHeight > l.clientHeight)).toBe(true);
  const toggle = (await button(page, "Show translation").boundingBox())!;
  const bar = (await page.locator("[data-lesson-action]").boundingBox())!;
  expect(toggle.y + toggle.height).toBeLessThanOrEqual(bar.y + 1);
  await page.setViewportSize(size);

  await button(page, "End session").click();
  await expect(page).toHaveURL(/\/practice\/tutor\/recap$/);
  await expectReleased(page);
  expect(api.ends).toEqual(["s1"]);
  await expect(page.getByText("Goal reached")).toBeVisible();
  await expect(page.getByText("một ly cà phê sữa đá", { exact: true })).toBeVisible();
  await expect(page.getByText("Practice this correction")).toBeVisible();
  await page.getByRole("button", { name: "Save to revisit" }).click();
  await expect(page.getByRole("button", { name: "Saved to revisit" })).toBeVisible();
  const words = page.locator("[data-recap-word]");
  expect(await words.count()).toBeGreaterThanOrEqual(3);
  await expect(page.getByText("AI suggestion").first()).toBeVisible();
  await button(page, "Hear sữa").click();
  await button(page, "Repeat sữa").click();
  await expect(page.getByText("Say it after the tutor:")).toBeVisible();
  expect(await page.evaluate(() => window.fakeTutor.micRequests)).toBe(1);
  await button(page, "Save sữa to My Words").click();
  await expect(button(page, "sữa is saved to My Words")).toBeVisible();
  await button(page, "Save transcript").click();
  await expect(button(page, "Delete transcript")).toBeVisible();
  await phoneCheck(page);

  await page.goto("/danh-van/review");
  await expect(page.locator("section.ami-card p[lang=vi]").filter({ hasText: "sữa" })).toBeVisible();
  await page.goto("/learn");
  await expect(page.getByText(/of 3 stars/)).toHaveCount(0);

  await page.goto("/practice/tutor");
  await expect(page.getByRole("heading", { name: "Saved to revisit" })).toBeVisible();
  await page.getByText(/^Vietnamese Café ·/).click();
  await button(page, "Delete transcript").click();
  await expect(page.getByRole("heading", { name: "Saved transcripts" })).toHaveCount(0);
  await button(page, "Delete all saved practice").click();
  await expect(page.getByRole("heading", { name: "Saved to revisit" })).toHaveCount(0);
});

test("a denied microphone falls back to typing", async ({ page }) => {
  await installFakeCall(page, { denyMic: true });
  const api = await mockTutorApi(page);
  await holdSetup(page);
  await button(page, "Start conversation").click();
  await expect(notice(page, "mic")).toBeVisible();
  expect(api.starts).toHaveLength(0);
  await phoneCheck(page);
  await button(page, "Type instead").click();
  await expect(page.getByText("Typing mode")).toBeVisible();
  expect(api.starts[0]).toMatchObject({ setup: { mode: "typed" } });
  await page.getByLabel("Type your reply").fill("Cho em một cái cà phê sữa đá.");
  await button(page, "Send").click();
  await expect(page.getByRole("list", { name: "Conversation captions" })).toContainText("Cho em một cái cà phê sữa đá.");
  await phoneCheck(page);
  await page.evaluate(() => window.fakeTutor.drop());
  await expect(page.getByText("The connection dropped")).toBeVisible();
  await expectReleased(page);
});

test("push to talk, expiry and leaving close the microphone", async ({ page }) => {
  await installFakeCall(page);
  const api = await mockTutorApi(page, { seconds: 15 });
  await holdSetup(page, { mode: "push_to_talk" });
  await button(page, "Start conversation").click();
  await expect(page.locator("[data-mic]")).toHaveAttribute("data-mic", "off");
  const hold = button(page, "Hold to talk");
  await hold.dispatchEvent("keydown", { key: " " });
  await expect(page.locator("[data-mic]")).toHaveAttribute("data-mic", "on");
  await page.waitForTimeout(500);
  await button(page, "Release to send").dispatchEvent("keyup", { key: " " });
  await expect(page.locator("[data-mic]")).toHaveAttribute("data-mic", "off");
  await expect.poll(() => sentTypes(page)).toContain("input_audio_buffer.commit");
  await page.evaluate(() => window.fakeTutor.learner("Cho em một cái cà phê sữa đá."));
  await expect(page.getByText("This conversation reached its time limit.")).toBeVisible({ timeout: 25_000 });
  await expectReleased(page);
  expect(api.starts[0]).toMatchObject({ setup: { mode: "push_to_talk" } });

  await button(page, "Practice again").click();
  await button(page, "Start conversation").click();
  await expect(button(page, "End session")).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/\/live$/);
  await expectReleased(page);
  await expect.poll(() => api.ends.length).toBe(2);
});

test("provider, network and quota problems are explained", async ({ page }) => {
  await installFakeCall(page);
  const api = await mockTutorApi(page, { startError: "provider_rejected" });
  await holdSetup(page);
  await button(page, "Start conversation").click();
  await expect(notice(page, "provider_rejected")).toBeVisible();
  await expectReleased(page);
  await phoneCheck(page);

  await page.route("**/api/live-tutor/session", (route) => route.abort());
  await button(page, "Try again").click();
  await expect(notice(page, "network")).toBeVisible();
  await expectReleased(page);

  api.blocked = "active_session";
  await page.goto("/practice/tutor");
  await expect(notice(page, "active_session")).toBeVisible();
  await button(page, "End the other conversation").click();
  await expect(page.getByRole("link", { name: "Choose a conversation" })).toBeVisible();

  api.blocked = "learner_quota";
  api.remaining = 0;
  await page.reload();
  await expect(notice(page, "learner_quota")).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose a conversation" })).toHaveCount(0);
  await phoneCheck(page, 0);

  api.status = { available: false, reason: "missing_key" };
  await page.reload();
  await expect(notice(page, "missing_key")).toBeVisible();
  await phoneCheck(page);
});

test("a finished lesson leads to lesson practice", async ({ page }) => {
  await installFakeCall(page);
  const api = await mockTutorApi(page);
  await page.goto("/learn/u1-l01");
  await button(page, "Hear the greeting").click();
  for (let i = 0; i < 2; i += 1) {
    for (const word of ["Xin", "chào"]) await button(page, new RegExp(`^${word}`, "i")).click();
    await button(page, "Check").click();
  }
  await expect(page.getByRole("link", { name: "Use this lesson in conversation" })).toBeVisible();
  await page.getByRole("link", { name: "Practice with your tutor" }).click();
  await page.getByRole("link", { name: "Choose a conversation" }).click();
  await expect(page.getByLabel("Lesson to practice")).toHaveValue("u1-l01");
  await phoneCheck(page);
  await button(page, "Back to conversations").click();
  await button(page, /^Lesson Practice/).click();
  await button(page, "Continue").click();
  await button(page, "Start conversation").click();
  await expect(button(page, "End session")).toBeVisible();
  expect(api.starts[0]).toMatchObject({ setup: { scenario: "lesson", lessonId: "u1-l01" } });
});
