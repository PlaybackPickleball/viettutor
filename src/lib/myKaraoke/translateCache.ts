/**
 * Device-local cache of successful My Karaoke translations.
 * Keyed by song id + lyric revision so reopen does not call the API again.
 */

import type { MyKaraokePhraseGloss } from "./types";

const CACHE_KEY = "ami-lingua.my-karaoke-translate.v1";
const NOTICE_KEY = "ami-lingua.my-karaoke-translate-notice.v1";

export type CachedTranslatedLine = {
  lineId: string;
  textVi: string;
  translationEn: string;
  phraseGlosses: MyKaraokePhraseGloss[];
  wordGlosses?: string[];
  wordContexts?: string[];
  phraseMeanings?: { start: number; end: number; text: string; meaning: string }[];
};

export type TranslateCacheEntry = {
  songId: string;
  lyricRevision: string;
  savedAt: string;
  lines: CachedTranslatedLine[];
};

type CacheFile = Record<string, TranslateCacheEntry>;

function loadAll(): CacheFile {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}") as CacheFile;
  } catch {
    return {};
  }
}

function saveAll(all: CacheFile) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CACHE_KEY, JSON.stringify(all));
}

export function readTranslateCache(
  songId: string,
  lyricRevision: string,
): TranslateCacheEntry | null {
  const hit = loadAll()[songId];
  if (!hit) return null;
  if (hit.lyricRevision !== lyricRevision) return null;
  return hit;
}

export function writeTranslateCache(entry: TranslateCacheEntry): void {
  const all = loadAll();
  all[entry.songId] = entry;
  saveAll(all);
}

export function invalidateTranslateCache(songId: string): void {
  const all = loadAll();
  if (!(songId in all)) return;
  delete all[songId];
  saveAll(all);
}

export function hasSeenTranslateNotice(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(NOTICE_KEY) === "1";
}

export function markTranslateNoticeSeen(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(NOTICE_KEY, "1");
}
