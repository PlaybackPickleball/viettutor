/** Device-local lyric sync for catalog karaoke. Never rewrites published timestamps. */

export type CatalogLyricSync = {
  /** Negative = lyrics earlier. Positive = lyrics later. */
  adjustMs: number;
  /** Per-line shift in ms. Positive = that line later. */
  lineSyncMs: Record<string, number>;
};

const KEY = "ami-lingua.karaoke-lyric-sync.v1";

export const NO_LYRIC_SYNC: CatalogLyricSync = { adjustMs: 0, lineSyncMs: {} };

function loadAll(): Record<string, CatalogLyricSync> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") as Record<string, CatalogLyricSync>;
  } catch {
    return {};
  }
}

export function loadCatalogLyricSync(songId: string): CatalogLyricSync {
  const saved = loadAll()[songId];
  if (!saved) return NO_LYRIC_SYNC;
  return {
    adjustMs: Number.isFinite(saved.adjustMs) ? saved.adjustMs : 0,
    lineSyncMs: saved.lineSyncMs && typeof saved.lineSyncMs === "object" ? saved.lineSyncMs : {},
  };
}

export function saveCatalogLyricSync(songId: string, sync: CatalogLyricSync): CatalogLyricSync {
  const next: CatalogLyricSync = {
    adjustMs: sync.adjustMs,
    lineSyncMs: { ...sync.lineSyncMs },
  };
  if (typeof window === "undefined") return next;
  const all = loadAll();
  const hasLines = Object.values(next.lineSyncMs).some((delta) => delta);
  if (!next.adjustMs && !hasLines) delete all[songId];
  else all[songId] = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage is blocked or full. The shift still applies until the page closes.
  }
  return next;
}
