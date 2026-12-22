/** One tap moves lyric timing by a quarter second. Hold repeats the same step. */
export const LYRIC_RETIME_STEP_MS = 250;

const CATALOG_KEY = "ami-lingua.karaoke-lyric-retime.v1";

/**
 * Catalog adjustment.
 * Negative = lyrics earlier. Positive = lyrics later.
 * Added to the song's published globalOffsetMs. Timestamps stay unchanged.
 */
export function nudgeCatalogAdjustMs(adjustMs: number, direction: "earlier" | "later"): number {
  return adjustMs + (direction === "earlier" ? -LYRIC_RETIME_STEP_MS : LYRIC_RETIME_STEP_MS);
}

/**
 * Imported songs store a positive lyricOffsetMs when lyrics highlight earlier.
 * The highlight clock is audio time plus this offset.
 */
export function nudgeImportedOffsetMs(lyricOffsetMs: number, direction: "earlier" | "later"): number {
  return lyricOffsetMs + (direction === "earlier" ? LYRIC_RETIME_STEP_MS : -LYRIC_RETIME_STEP_MS);
}

/** Highlight clock for catalog playback, including the learner adjustment. */
export function catalogHighlightMs(
  audioMs: number,
  globalOffsetMs: number | undefined,
  adjustMs: number,
): number {
  return audioMs - (globalOffsetMs ?? 0) - adjustMs;
}

/** Audio seconds where a catalog lyric timestamp is heard after the adjustment. */
export function catalogAudioSecForLyricMs(
  lyricMs: number,
  globalOffsetMs: number | undefined,
  adjustMs: number,
): number {
  return Math.max(0, (lyricMs + (globalOffsetMs ?? 0) + adjustMs) / 1000);
}

/** Audio seconds where an imported lyric timestamp is heard after lyricOffsetMs. */
export function importedAudioSecForLyricSec(lyricSec: number, lyricOffsetMs: number): number {
  return Math.max(0, lyricSec - lyricOffsetMs / 1000);
}

export function formatLyricShift(adjustMs: number): string {
  const rounded = Math.round(adjustMs);
  if (!rounded) return "Lyrics on time";
  const seconds = (Math.abs(rounded) / 1000).toFixed(2);
  return rounded < 0 ? `Lyrics ${seconds}s earlier` : `Lyrics ${seconds}s later`;
}

/** Imported offset uses the opposite sign from the catalog adjustment. */
export function importedOffsetToAdjustMs(lyricOffsetMs: number | undefined): number {
  return -(lyricOffsetMs ?? 0);
}

export function loadCatalogLyricAdjustMs(songId: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const all = JSON.parse(localStorage.getItem(CATALOG_KEY) || "{}") as Record<string, unknown>;
    const value = all[songId];
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export function saveCatalogLyricAdjustMs(songId: string, adjustMs: number): number {
  const next = Math.round(adjustMs);
  if (typeof window === "undefined") return next;
  try {
    const all = JSON.parse(localStorage.getItem(CATALOG_KEY) || "{}") as Record<string, number>;
    if (!next) delete all[songId];
    else all[songId] = next;
    localStorage.setItem(CATALOG_KEY, JSON.stringify(all));
  } catch {
    /* private mode or blocked storage — keep the in-memory shift */
  }
  return next;
}
