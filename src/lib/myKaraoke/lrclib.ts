/** LRCLIB search. Lyrics only — never send the audio file. */

export type LrclibHit = {
  id: number;
  trackName: string;
  artistName: string;
  duration: number | null;
  plainLyrics: string | null;
  syncedLyrics: string | null;
};

const LRCLIB_SEARCH = "https://lrclib.net/api/search";

export async function searchLrclib(query: string): Promise<LrclibHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `${LRCLIB_SEARCH}?q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error("LRCLIB search failed");
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) return [];
  const hits: LrclibHit[] = [];
  for (const row of data.slice(0, 8)) {
    if (!row || typeof row !== "object") continue;
    const rec = row as Record<string, unknown>;
    const id = typeof rec.id === "number" ? rec.id : Number(rec.id);
    if (!Number.isFinite(id)) continue;
    hits.push({
      id,
      trackName: String(rec.trackName || rec.name || "Untitled"),
      artistName: String(rec.artistName || ""),
      duration: typeof rec.duration === "number" ? rec.duration : null,
      plainLyrics: typeof rec.plainLyrics === "string" ? rec.plainLyrics : null,
      syncedLyrics: typeof rec.syncedLyrics === "string" ? rec.syncedLyrics : null,
    });
  }
  return hits;
}

export function lyricsFromLrclibHit(hit: LrclibHit): { text: string; synced: boolean } | null {
  if (hit.syncedLyrics?.trim()) return { text: hit.syncedLyrics, synced: true };
  if (hit.plainLyrics?.trim()) return { text: hit.plainLyrics, synced: false };
  return null;
}
