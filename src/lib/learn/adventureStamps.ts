/** Location stamps and the learner's map settings. A stamp needs every lesson in its chapter finished. */

import { CHAPTER_IDS, loadAdventureMap, type Chapter, type ChapterId } from "./adventureMap";

const KEY = "ami-lingua.adventure.v1";
const SEEN_KEY = "ami-lingua.map-seen.v1";

export type MapView = "map" | "list";
type AdventureState = {
  version: 1;
  view: MapView;
  /** When each stamp was collected. A collected stamp is never taken back. */
  stamps: Partial<Record<ChapterId, string>>;
};

export function loadAdventure(): AdventureState {
  const empty: AdventureState = { version: 1, view: "map", stamps: {} };
  if (typeof window === "undefined") return empty;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<AdventureState> | null;
    if (parsed?.version !== 1) return empty;
    const stamps = parsed.stamps ?? {};
    return {
      version: 1,
      view: parsed.view === "list" ? "list" : "map",
      stamps: Object.fromEntries(
        CHAPTER_IDS.filter((id) => typeof stamps[id] === "string").map((id) => [id, stamps[id]]),
      ),
    };
  } catch {
    return empty;
  }
}

function save(state: AdventureState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* The map still works from lesson progress. */
  }
}

export function saveMapView(view: MapView) {
  save({ ...loadAdventure(), view });
}

/** Stamps every newly finished chapter and returns those chapters, so each is celebrated once. */
export function collectStamps(chapters: Chapter[] = loadAdventureMap()): Chapter[] {
  const state = loadAdventure();
  const earned = chapters.filter((c) => c.done && !state.stamps[c.id]);
  if (earned.length > 0) {
    const now = new Date().toISOString();
    save({ ...state, stamps: { ...state.stamps, ...Object.fromEntries(earned.map((c) => [c.id, now])) } });
  }
  return earned;
}

/** Checkpoints finished since the map was last open in this browser tab. */
export function takeNewlyCompleted(completedIds: string[]): string[] {
  try {
    const raw = window.sessionStorage.getItem(SEEN_KEY);
    window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(completedIds));
    if (!raw) return [];
    const seen = new Set(JSON.parse(raw) as string[]);
    return completedIds.filter((id) => !seen.has(id));
  } catch {
    return [];
  }
}
