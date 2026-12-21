/** Quick Translate — EN ↔ VI lookup + optional server assist. */

export type TranslateDirection = "en_to_vi" | "vi_to_en";

/** Optional register — never guess who someone is; only apply when the learner picks one. */
export type TranslateContext =
  | "neutral"
  | "family"
  | "friend"
  | "polite"
  | "child"
  | "mother"
  | "father"
  | "chi"
  | "anh"
  | "em";

export type AudioStatus =
  | "native_reviewed"
  | "native_unreviewed"
  | "tts_fallback"
  | "missing";

export type QuickTranslateAudio = {
  /** Vietnamese text to speak (Hear / Slow). */
  speakText: string;
  nativePath: string | null;
  status: AudioStatus;
  /** Honest label for the learner. */
  label: string;
  traceNote?: string;
};

export type QuickTranslateHit = {
  ok: true;
  source: "local" | "server";
  direction: TranslateDirection;
  kind: "word" | "sentence";
  /** Normalized input that matched (or what was sent). */
  query: string;
  /** Primary natural translation (or gloss for a word). */
  translation: string;
  /** Most common meaning for words (may match translation). */
  meaning?: string;
  example?: { vi: string; en: string };
  contextApplied: TranslateContext;
  contextNote?: string;
  audio: QuickTranslateAudio;
  /** Shown when server AI was used or local-only mode. */
  providerNote?: string;
};

export type QuickTranslateMiss = {
  ok: false;
  code: "empty" | "too_long" | "not_found" | "local_only" | "rate_limited" | "ai_error";
  message: string;
  /** True when OPENAI is unset — UI should not invent. */
  localOnly?: boolean;
};

export type QuickTranslateResponse = QuickTranslateHit | QuickTranslateMiss;

export const QT_MAX_CHARS = 160;
export const QT_CONTEXT_LABELS: Record<
  Exclude<TranslateContext, "neutral" | "family">,
  { en: string; hint: string }
> = {
  child: { en: "To my child", hint: "A parent speaking to their child uses con." },
  mother: { en: "To Má", hint: "Speaking to your mother: Má ăn cơm chưa?" },
  father: { en: "To Ba", hint: "Speaking to your father: Ba ăn cơm chưa?" },
  friend: { en: "To a friend", hint: "Casual with a friend — Bạn ăn cơm chưa?" },
  chi: { en: "To chị", hint: "An older woman addressed as chị." },
  anh: { en: "To anh", hint: "An older man addressed as anh." },
  em: { en: "To em", hint: "A younger person addressed as em." },
  polite: { en: "Polite", hint: "Polite / soft register without guessing who they are." },
};
