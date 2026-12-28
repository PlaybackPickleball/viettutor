import { expect, type Page } from "@playwright/test";

/** Phone checks shared by every main screen: width, tap size, and nothing trapped under the tab bar. */
export async function expectPhoneLayout(page: Page) {
  const problems = await page.evaluate(async () => {
    const out: string[] = [];
    const shown = (el: Element) => {
      const box = el.getBoundingClientRect();
      return el.checkVisibility({ visibilityProperty: true }) && box.width > 1 && box.height > 1;
    };
    const name = (el: Element) =>
      (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40);

    if (document.documentElement.scrollWidth > window.innerWidth) out.push("scrolls sideways");

    const nav = document.querySelector('nav[aria-label="Primary"]');
    const controls = [...document.querySelectorAll("a, button, select, summary, input")].filter(shown);
    for (const el of controls) {
      const box = (el.closest("label") ?? el).getBoundingClientRect();
      if (box.height < 43.5 || box.width < 43.5) {
        out.push(`small target ${Math.round(box.width)}x${Math.round(box.height)}: ${name(el)}`);
      }
    }

    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const action = document.querySelector("[data-lesson-action]");
    // Lessons and players have no tab bar, so there only the screen edge counts.
    const covered = nav?.getBoundingClientRect().top ?? window.innerHeight;
    if (action && action.getBoundingClientRect().bottom > covered + 1)
      out.push("lesson action is under the tab bar");
    for (const el of controls) {
      if (nav?.contains(el) || action?.contains(el)) continue;
      // Rows inside a scrolling panel are reachable when the panel itself clears the tab bar.
      const panel = el.closest(".overflow-y-auto");
      const box = (panel ?? el).getBoundingClientRect();
      if (box.bottom > covered + 1 && box.top < window.innerHeight)
        out.push(`under the tab bar: ${name(el)}`);
    }
    window.scrollTo(0, 0);
    return out;
  });
  expect(problems).toEqual([]);
}
