/** Reduced motion and simplified artwork. Set on <html> so CSS can follow them. */

import type { KeyValueStore } from "@/lib/experience/store";

export const COMFORT_KEY = "ami-lingua.comfort.v1";

export type Comfort = { calmMotion: boolean; simpleArt: boolean };

export function loadComfort(store: KeyValueStore): Comfort {
  try {
    const saved = JSON.parse(store.getItem(COMFORT_KEY) ?? "null") as Partial<Comfort> | null;
    return { calmMotion: saved?.calmMotion === true, simpleArt: saved?.simpleArt === true };
  } catch {
    return { calmMotion: false, simpleArt: false };
  }
}

export function saveComfort(store: KeyValueStore, next: Comfort) {
  store.setItem(COMFORT_KEY, JSON.stringify({ version: 1, ...next }));
  const { dataset } = document.documentElement;
  dataset.motion = next.calmMotion ? "reduce" : "";
  dataset.art = next.simpleArt ? "simple" : "";
}

/** Runs before the first paint, so hidden art never flashes or downloads. */
export const COMFORT_BOOT = `try{var c=JSON.parse(localStorage.getItem("${COMFORT_KEY}")||"{}")||{},d=document.documentElement.dataset;if(c.calmMotion===true)d.motion="reduce";if(c.simpleArt===true)d.art="simple"}catch(e){}`;

/** For scrolling and other movement that CSS cannot stop. */
export function prefersCalmMotion(): boolean {
  return (
    document.documentElement.dataset.motion === "reduce" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
