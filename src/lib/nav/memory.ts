/**
 * Where the learner was in each tab, for this browser tab only.
 * Lesson steps live in the progress stores. This keeps the page and scroll.
 */

import { TAB_ROOT, tabForPath, type TabId } from "./tabs";

const KEY = "ami-lingua.nav.v1";

type NavMemory = {
  current: string | null;
  previous: string | null;
  tabs: Partial<Record<TabId, string>>;
  scroll: Record<string, number>;
  restore: string | null;
};

const EMPTY: NavMemory = { current: null, previous: null, tabs: {}, scroll: {}, restore: null };

function read(): NavMemory {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<NavMemory>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function write(next: NavMemory) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Navigation still works without the memory. */
  }
}

function pathOf(url: string): string {
  return url.split("?")[0]!;
}

export function recordVisit(url: string) {
  const mem = read();
  if (mem.current === url) return;
  const tab = tabForPath(pathOf(url));
  write({
    ...mem,
    current: url,
    previous: mem.current,
    tabs: tab ? { ...mem.tabs, [tab]: url } : mem.tabs,
  });
}

export function recordScroll(url: string, y: number) {
  const mem = read();
  write({ ...mem, scroll: { ...mem.scroll, [url]: Math.round(y) } });
}

/** Ask the next visit to this page to reopen at its saved scroll position. */
export function requestScrollRestore(url: string) {
  write({ ...read(), restore: url });
}

export function takeScrollRestore(url: string): number | null {
  const mem = read();
  if (mem.restore !== url) return null;
  write({ ...mem, restore: null });
  return mem.scroll[url] ?? null;
}

/** Another tab reopens its last screen. The active tab goes back to its root. */
export function tabTarget(tab: TabId, currentPath: string): string {
  const active = tabForPath(currentPath);
  if (tab === active || tab === "home") return TAB_ROOT[tab];
  return read().tabs[tab] ?? TAB_ROOT[tab];
}

/** A finished lesson should not be reopened by its tab. */
export function forgetTabPage(path: string) {
  const mem = read();
  const tab = tabForPath(path);
  if (!tab || !mem.tabs[tab] || pathOf(mem.tabs[tab]) !== path) return;
  write({ ...mem, tabs: { ...mem.tabs, [tab]: TAB_ROOT[tab] } });
}

/** The Learn screen this page was opened from: the map, or a level's overview. */
export function learnScreenBefore(): string | null {
  const { previous } = read();
  return previous && /^\/learn(\/level\/|\?|$)/.test(previous) ? pathOf(previous) : null;
}

export function cameFrom(parent: string): boolean {
  const { previous } = read();
  return previous !== null && pathOf(previous) === pathOf(parent);
}
