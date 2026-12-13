import { isApprovedKaraokeSongId } from "./approvedIds";
import type { KaraokeSong } from "./types";

/** Runtime overrides registered from approved API responses (client). */
const runtimeOverrides: Record<string, KaraokeSong> = {};

export function registerKaraokeOverride(song: KaraokeSong): void {
  runtimeOverrides[song.id] = song;
}

export function clearKaraokeOverride(id: string): void {
  delete runtimeOverrides[id];
}

/** Client-safe: only returns docs already fetched via /api/sing/karaoke (or tests). */
export function getKaraokeSong(id: string): KaraokeSong | undefined {
  const doc = runtimeOverrides[id];
  if (!doc || doc.publishStatus !== "approved") return undefined;
  return doc;
}

export function listKaraokeSongs(): KaraokeSong[] {
  return Object.values(runtimeOverrides).filter((d) => d.publishStatus === "approved");
}

export function hasApprovedKaraoke(id: string): boolean {
  return isApprovedKaraokeSongId(id) || Boolean(getKaraokeSong(id));
}
