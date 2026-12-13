import "server-only";
import { XIN_CHAO_BILINGUAL } from "./fixtures/xin-chao-bilingual";
import { HAT_MUA_KARAOKE, NGAY_MAI_KARAOKE } from "./fixtures/loadFixture";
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
