/** LRCLIB search. Sends title, artist, and duration only — never the audio file. */

import { stripVietnameseAccents } from "./audioMeta";

export type LrclibHit = {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number | null;
  plainLyrics: string | null;
  syncedLyrics: string | null;
  instrumental: boolean;
};

export type LrclibSearchInput = {
  title: string;
  artist?: string;
  durationSec?: number;
  /** When true, search without Vietnamese accents. */
  withoutAccents?: boolean;
};

const LRCLIB_SEARCH = "https://lrclib.net/api/search";
const CLIENT = "AMi Viet (https://ami-lingua.apps.grok.bot)";

let nextAllowedAt = 0;

function fold(value: string): string {
  return stripVietnameseAccents(value).toLocaleLowerCase("en").replace(/\s+/g, " ").trim();
}

function parseHit(row: unknown): LrclibHit | null {
  if (!row || typeof row !== "object") return null;
  const rec = row as Record<string, unknown>;
  const id = typeof rec.id === "number" ? rec.id : Number(rec.id);
  if (!Number.isFinite(id)) return null;
  return {
    id,
    trackName: String(rec.trackName || rec.name || "Untitled"),
    artistName: String(rec.artistName || ""),
    albumName: String(rec.albumName || ""),
    duration: typeof rec.duration === "number" ? rec.duration : null,
    plainLyrics: typeof rec.plainLyrics === "string" ? rec.plainLyrics : null,
    syncedLyrics: typeof rec.syncedLyrics === "string" ? rec.syncedLyrics : null,
    instrumental: rec.instrumental === true,
  };
}

export function rankLrclibHits(
  hits: LrclibHit[],
  input: { title: string; artist?: string; durationSec?: number },
): LrclibHit[] {
  const title = fold(input.title);
  const artist = fold(input.artist || "");
  const duration = input.durationSec && input.durationSec > 0 ? input.durationSec : null;
  return [...hits].sort((a, b) => score(b) - score(a));

  function score(hit: LrclibHit): number {
    let value = 0;
    const hitTitle = fold(hit.trackName);
    const hitArtist = fold(hit.artistName);
    if (title && hitTitle === title) value += 50;
    else if (title && (hitTitle.includes(title) || title.includes(hitTitle))) value += 20;
    if (artist && hitArtist === artist) value += 30;
    else if (artist && hitArtist.includes(artist)) value += 12;
    if (duration != null && hit.duration != null) {
      const delta = Math.abs(hit.duration - duration);
      if (delta <= 2) value += 25;
      else if (delta <= 5) value += 10;
    }
    if (hit.syncedLyrics?.trim()) value += 15;
    else if (hit.plainLyrics?.trim()) value += 5;
    if (hit.instrumental) value -= 40;
    return value;
  }
}

async function waitForSlot() {
  const wait = nextAllowedAt - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}

function rememberRetry(res: Response) {
  const retry = Number(res.headers.get("retry-after") || "0");
  if (res.status === 429 || res.status === 503) {
    const seconds = Number.isFinite(retry) && retry > 0 ? retry : 2;
    const jitter = seconds * (1 + Math.random() * 0.3);
    nextAllowedAt = Date.now() + jitter * 1000;
  } else {
    nextAllowedAt = Date.now() + 300;
  }
}

export async function searchLrclib(input: string | LrclibSearchInput): Promise<LrclibHit[]> {
  const query: LrclibSearchInput = typeof input === "string" ? { title: input } : input;
  const title = (query.withoutAccents ? stripVietnameseAccents(query.title) : query.title).trim();
  const artist = (
    query.withoutAccents ? stripVietnameseAccents(query.artist || "") : query.artist || ""
  ).trim();
  if (title.length < 2 && artist.length < 2) return [];

  const params = new URLSearchParams();
  if (title && artist) {
    params.set("track_name", title);
    params.set("artist_name", artist);
  } else {
    params.set("q", title || artist);
  }

  await waitForSlot();
  const headers: Record<string, string> = { Accept: "application/json" };
  // Browsers cannot set User-Agent. LRCLIB accepts this identification header.
  headers["Lrclib-Client"] = CLIENT;

  let res: Response;
  try {
    res = await fetch(`${LRCLIB_SEARCH}?${params.toString()}`, { headers });
  } catch {
    // A custom header can fail CORS preflight. Retry without it.
    res = await fetch(`${LRCLIB_SEARCH}?${params.toString()}`, {
      headers: { Accept: "application/json" },
    });
  }
  rememberRetry(res);
  if (res.status === 429 || res.status === 503) {
    throw new Error("Lyrics search is busy. Wait a moment, then try again.");
  }
  if (!res.ok) throw new Error("Lyrics search is unavailable right now.");
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) return [];
  const hits = data.map(parseHit).filter((hit): hit is LrclibHit => Boolean(hit));
  return rankLrclibHits(hits, {
    title: query.title,
    artist: query.artist,
    durationSec: query.durationSec,
  }).slice(0, 12);
}

export function lyricsFromLrclibHit(hit: LrclibHit): { text: string; synced: boolean } | null {
  if (hit.syncedLyrics?.trim()) return { text: hit.syncedLyrics, synced: true };
  if (hit.plainLyrics?.trim()) return { text: hit.plainLyrics, synced: false };
  return null;
}

export function formatTrackDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return "";
  const whole = Math.round(seconds);
  const min = Math.floor(whole / 60);
  const sec = whole % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}
