/**
 * Scrolls a lesson marker into the space above the lesson card and tab bar.
 * Stays put when the marker already shows there, unless `fromTop` asks for the opening position.
 */
export function centerCheckpoint(selector: string, { smooth = false, fromTop = false } = {}) {
  const node = document.querySelector(selector);
  if (!node) return;
  const height = (el: string) => document.querySelector(el)?.getBoundingClientRect().height ?? 0;
  const visible =
    window.innerHeight - height('nav[aria-label="Primary"]') - height('[aria-label="Selected lesson"]') - 16;
  const box = node.getBoundingClientRect();
  if (!fromTop && box.top >= 0 && box.bottom <= visible) return;
  const top = box.top + window.scrollY;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({
    // The top of the page wins when the marker already shows from there.
    top: top + box.height <= visible ? 0 : top + box.height / 2 - visible / 2,
    behavior: smooth && !calm ? "smooth" : "instant",
  });
}
