import type { Page } from "@playwright/test";

/** Drive one Foundations exercise forward (Hear/Say auto-advance; others tap Next). */
export async function completeCurrentExercise(page: Page) {
  const nextBtn = page.getByRole("button", { name: /^Next$/ });
  const completeHeading = page.getByRole("heading", { name: /Lesson complete/i });

  async function advancedPastCurrent(): Promise<boolean> {
    if (await completeHeading.isVisible().catch(() => false)) return true;
    // Next gone and no longer on the same gate buttons → parent advanced.
    return !(await nextBtn.isVisible().catch(() => false));
  }

  // listen-type (Recall) — must run before generic Hear Listen (same ListenControls).
  if (await page.getByText(/Type what you heard/i).isVisible().catch(() => false)) {
    const listenRecall = page.locator("button.teacher-btn-primary").filter({ hasText: /^Listen$/ });
    if (await listenRecall.isVisible().catch(() => false)) {
      await listenRecall.click();
    }
    await page.getByRole("button", { name: /^Reveal$/ }).click({ timeout: 12_000 });
    await page.getByRole("button", { name: /^Continue$/ }).click();
    await nextBtn.click();
    return;
  }

  // Already listened on hear-sound — advances directly (no Next).
  const heard = page.getByRole("button", { name: /Continue → Recognize|^I heard it$/i });
  if (await heard.isVisible().catch(() => false)) {
    await heard.click();
    await heard.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => undefined);
    return;
  }

  // speak-compare / Pronunciation coach — Skip speaking auto-advances.
  const coachOrSpeak =
    (await page.getByText(/Pronunciation coach/i).isVisible().catch(() => false)) ||
    (await page
      .getByRole("button", { name: /Record pronunciation|Record your pronunciation/i })
      .isVisible()
      .catch(() => false));
  if (coachOrSpeak) {
    const skip = page.getByRole("button", { name: /Skip speaking/i });
    await skip.click();
    await skip.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => undefined);
    return;
  }

  // hear-sound — start listen, then Continue → Recognize advances directly.
  // Listening checks also show Listen, but they do not have this continue control.
  const listenFirst = page.getByRole("button", { name: /^Listen first$/i });
  if (await listenFirst.isVisible().catch(() => false)) {
    await listenFirst.click();
    const heardBtn = page.getByRole("button", { name: /Continue → Recognize|^I heard it$/i });
    await heardBtn.click({ timeout: 12_000 });
    await heardBtn.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => undefined);
    return;
  }

  // build-syllable — play sequence (TTS may fail; builder still stamps)
  const playSequence = page.getByRole("button", { name: /Play sequence/i });
  if (await playSequence.isVisible().catch(() => false)) {
    await playSequence.click();
    const buildContinue = page.getByRole("button", { name: /^Continue$/ });
    await buildContinue.waitFor({ timeout: 15_000 });
    await buildContinue.click();
    await nextBtn.click();
    return;
  }

  // write-trace skip
  const skipTrace = page.getByRole("button", { name: /Skip trace/i });
  if (await skipTrace.isVisible().catch(() => false)) {
    await skipTrace.click();
    await nextBtn.click();
    return;
  }

  // read-without-help
  const reveal = page.getByRole("button", { name: /Reveal meaning/i });
  if (await reveal.isVisible().catch(() => false)) {
    await reveal.click();
  }
  if (
    (await page.getByRole("button", { name: /^Continue$/ }).isVisible().catch(() => false)) &&
    !(await page.getByText(/Pronunciation coach|Record pronunciation/i).isVisible().catch(() => false))
  ) {
    await page.getByRole("button", { name: /^Continue$/ }).click();
    await nextBtn.click();
    return;
  }

  // MCQ — listening checks stay disabled until playback or reading practice.
  const choices = page.locator("button.ami-card");
  if (await choices.first().isVisible().catch(() => false)) {
    if (await choices.first().isDisabled().catch(() => false)) {
      const listenChoice = page.locator("button.teacher-btn-primary").filter({ hasText: /^Listen$|^Retry$/ });
      if (await listenChoice.isVisible().catch(() => false)) {
        await listenChoice.click();
        await page
          .waitForFunction(
            () => {
              const card = document.querySelector("button.ami-card");
              return Boolean(card && !(card as HTMLButtonElement).disabled);
            },
            undefined,
            { timeout: 12_000 },
          )
          .catch(() => undefined);
      }
      if (await choices.first().isDisabled().catch(() => false)) {
        const reading = page.getByRole("button", { name: /reading practice/i });
        if (await reading.isVisible().catch(() => false)) await reading.click();
      }
    }
    const n = await choices.count();
    for (let i = 0; i < n; i++) {
      const card = choices.nth(i);
      if (await card.isDisabled().catch(() => false)) continue;
      await card.click();
      if (await nextBtn.isVisible().catch(() => false)) {
        await nextBtn.click();
        return;
      }
    }
    const hint = page.getByRole("button", { name: /Need a hint/i });
    if (await hint.isVisible().catch(() => false)) await hint.click();
    for (let i = 0; i < n; i++) {
      const card = choices.nth(i);
      if (await card.isDisabled().catch(() => false)) continue;
      await card.click();
      if (await nextBtn.isVisible().catch(() => false)) {
        await nextBtn.click();
        return;
      }
    }
  }

  if (await advancedPastCurrent()) return;

  throw new Error("Could not complete current path exercise — unknown UI state");
}

export async function completePathLesson(page: Page, maxExercises = 12) {
  for (let i = 0; i < maxExercises; i++) {
    if (await page.getByRole("heading", { name: /Lesson complete/i }).isVisible().catch(() => false)) {
      return;
    }
    await completeCurrentExercise(page);
  }
  await page.getByRole("heading", { name: /Lesson complete/i }).waitFor({ timeout: 10_000 });
}
