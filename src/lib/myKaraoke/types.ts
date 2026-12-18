/** Learner-owned private karaoke — device-local only. */

export type MyKaraokeTranslationSource = "manual" | "machine" | "none";

/** Real word clock from enhanced LRC only — never invent when the line only has start/end. */
export type MyKaraokeWordTiming = {
  id: string;
  text: string;
  /** Seconds — present only when imported from word-timed LRC. */
  start: number;
  end: number;
};

export type MyKaraokeLine = {
  id: string;
  /** Vietnamese lyric text — accents preserved; repeated choruses are separate lines. */
  textVi: string;
  /** Optional English under the line. */
  textEn: string;
  translationSource: MyKaraokeTranslationSource;
  /** Seconds from audio start; null until the learner marks sync. */
  start: number | null;
  end: number | null;
  /**
   * Optional real word timings (enhanced LRC). Absent/empty = line-level timing only;
   * sing-along fills the whole line from start→end (does not invent per-word clocks).
   */
  words?: MyKaraokeWordTiming[];
};

export type MyKaraokeSongMeta = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  audioFileName: string | null;
  audioMime: string | null;
  durationSec: number;
  byteSize: number;
  /** Learner acknowledged rights on import. */
  permissionAck: boolean;
  lines: MyKaraokeLine[];
  /**
   * True when at least one line has a real start timestamp from sync or .lrc.
   * Untimed songs still allow play + read/tap without fake highlights.
   */
  hasTiming: boolean;
};

export const MY_KARAOKE_ID_PREFIX = "my-";

export function isMyKaraokeId(id: string): boolean {
  return id.startsWith(MY_KARAOKE_ID_PREFIX);
}

export function newMyKaraokeId(): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}`;
  return `${MY_KARAOKE_ID_PREFIX}${rand}`;
}
