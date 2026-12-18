/** Learner-owned private karaoke — device-local only. */

export type MyKaraokeTranslationSource = "manual" | "machine" | "none";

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
