/** Client-safe list of songs with approved bilingual karaoke docs (no lyric payloads). */
export const APPROVED_KARAOKE_SONG_IDS = [
  "ngay-mai-nguoi-ta-lay-chong",
  "hat-mua-vuong-van",
] as const;

export type ApprovedKaraokeSongId = (typeof APPROVED_KARAOKE_SONG_IDS)[number];

/** Line totals for progress UI without shipping full karaoke JSON to the client. */
export const APPROVED_KARAOKE_LINE_TOTALS: Record<ApprovedKaraokeSongId, number> = {
  "ngay-mai-nguoi-ta-lay-chong": 37,
  "hat-mua-vuong-van": 29,
};

export function isApprovedKaraokeSongId(id: string): boolean {
  return (APPROVED_KARAOKE_SONG_IDS as readonly string[]).includes(id);
}
