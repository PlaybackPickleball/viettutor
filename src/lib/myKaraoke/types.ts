/** Learner-owned private karaoke — device-local only. */

export type MyKaraokeTranslationSource = "manual" | "machine" | "none";

/** Inclusive token indexes into the original Vietnamese tokens for this line. */
export type MyKaraokePhraseGloss = {
  start: number;
  end: number;
  textEn: string;
};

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
  /** Optional English under the line (full-phrase translation, catalog style). */
  textEn: string;
  translationSource: MyKaraokeTranslationSource;
  /**
   * Per-word EN glosses aligned to `splitWords(textVi)` — shown under each VI word
   * like catalog Learn/Sing. Prefer these over guessing from the full-line EN.
   * Kept for older saved songs; new translations store `phraseGlosses`.
   */
  wordGlosses?: string[];
  /**
   * Phrase/word glosses with validated start/end token indexes.
   * Multi-syllable Vietnamese words share one gloss (e.g. “bây giờ” → “now”).
   */
  phraseGlosses?: MyKaraokePhraseGloss[];
  /**
   * Short English meaning for each original token, same order as the lyric.
   * Shown under each Vietnamese word. Phrase meanings stay on `phraseGlosses`.
   */
  wordContexts?: string[];
  /** Compound or expression meanings mapped to the original token span. */
  phraseMeanings?: { start: number; end: number; text: string; meaning: string }[];
  /** Seconds from audio start; null until the learner marks sync. */
  start: number | null;
  end: number | null;
  /**
   * Optional real word timings (enhanced LRC). Absent/empty = line clocks only;
   * sing UI may pace words evenly across start→end for display (catalog look), not STT.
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
  /** Hash of line ids + Vietnamese text; translations cache against this. */
  lyricRevision?: string;
  /** After a successful translate, learner can hide the English layers. */
  showEnglish?: boolean;
  /**
   * Extra lyric shift in milliseconds.
   * Positive = lyrics highlight earlier relative to the audio.
   */
  lyricOffsetMs?: number;
  /**
   * Per-line shift in milliseconds. Positive = that line later.
   * Original imported start/end values stay unchanged.
   */
  lineSyncMs?: Record<string, number>;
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
