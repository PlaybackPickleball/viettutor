import "server-only";
import { toGatedPlaybackUrl } from "@/lib/sing/masters";
import { XIN_CHAO_BILINGUAL } from "./fixtures/xin-chao-bilingual";
import { HAT_MUA_KARAOKE, NGAY_MAI_KARAOKE } from "./fixtures/loadFixture";
import { parseSafeSongId } from "./safeId";
import { readApprovedSong } from "./store";
import type { KaraokeSong } from "./types";

/** Full karaoke documents — server routes only (not imported by client components). */
const FIXTURES: Record<string, KaraokeSong> = {
  [XIN_CHAO_BILINGUAL.id]: XIN_CHAO_BILINGUAL,
  [NGAY_MAI_KARAOKE.id]: NGAY_MAI_KARAOKE,
  [HAT_MUA_KARAOKE.id]: HAT_MUA_KARAOKE,
};

export function getFixtureKaraokeSong(id: string): KaraokeSong | undefined {
  return FIXTURES[id];
}

export function listFixtureKaraokeSongs(): KaraokeSong[] {
  return Object.values(FIXTURES).filter((d) => d.publishStatus === "approved");
}

/** Approved karaoke doc for premade playback (admin override, else bundled fixture). */
export async function getPlaybackKaraokeSong(
  songId: string,
): Promise<KaraokeSong | undefined> {
  const id = parseSafeSongId(songId);
  if (!id) return undefined;
  const approved = await readApprovedSong(id);
  const doc = approved ?? getFixtureKaraokeSong(id);
  if (!doc || doc.publishStatus !== "approved") return undefined;
  return { ...doc, audioUrl: toGatedPlaybackUrl(doc.id, doc.audioUrl) };
}
