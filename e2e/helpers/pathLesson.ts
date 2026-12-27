import type { Page } from "@playwright/test";

/**
 * Move one path exercise forward through its single bottom action.
 * Speaking, tracing and building are skipped; questions are answered.
 */
export async function completeCurrentExercise(page: Page) {
  const step = page.getByText(/^Step \d+ of \d+/).first();
  const before = await step.innerText();
  const primary = page.locator("[data-lesson-action] button").first();
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });

  const label = (await primary.innerText()).trim();
  if (label === "Listen first") {
    await primary.click();
    await button("Continue").click();
  } else if (/^(Skip|Continue)/.test(label)) {
    await primary.click();
  } else if (label === "Check") {
    await button(/^(Listen|Replay)$/).click();
    await button("Show the answer").click();
    await button("Next").click();
  } else {
    const choices = page.locator("button.ami-card");
    if (await choices.first().isDisabled()) await button(/^(Listen|Retry)$/).click();
    for (let i = 0; i < (await choices.count()); i++) {
      if (await primary.isEnabled()) break;
      await choices.nth(i).click();
    }
    await primary.click();
  }

  // The next step shows a new counter; the last one is replaced by the finish screen.
  await page.waitForFunction((text) => !document.body.innerText.includes(text), before.split(" · ")[0]!);
}

export async function completePathLesson(page: Page, maxExercises = 12) {
  const complete = page.getByRole("heading", { name: /Lesson complete/i });
  for (let i = 0; i < maxExercises; i++) {
    if (await complete.isVisible()) return;
    await completeCurrentExercise(page);
  }
  await complete.waitFor({ timeout: 10_000 });
}
