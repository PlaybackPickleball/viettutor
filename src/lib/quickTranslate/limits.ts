/** Quick Translator cost and input limits. Server reads env; defaults match the MVP brief. */

export const TRANSLATION_MAX_INPUT_LENGTH_DEFAULT = 500;
export const TRANSLATION_MONTHLY_CHAR_LIMIT_DEFAULT = 450_000;
export const TRANSLATION_DAILY_USER_CHAR_LIMIT_DEFAULT = 1_000;
/** A full imported song needs more than one Quick Translate sentence. */
export const KARAOKE_TRANSLATE_DAILY_CHAR_LIMIT_DEFAULT = 40_000;

/** Google Cloud Translation list price used only for the admin estimate. */
export const GOOGLE_TRANSLATE_USD_PER_MILLION = 20;
/** Eligible standard usage often includes a monthly free allowance. Estimate only. */
export const GOOGLE_TRANSLATE_FREE_CHARS = 500_000;

export const USAGE_LIMIT_MESSAGE =
  "Our translation service has reached its current usage limit. Please try again later.";

function positiveInt(raw: string | undefined, fallback: number, cap?: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  const rounded = Math.floor(n);
  if (cap != null) return Math.min(rounded, cap);
  return rounded;
}

export function translationMaxInputLength(): number {
  return positiveInt(
    process.env.TRANSLATION_MAX_INPUT_LENGTH,
    TRANSLATION_MAX_INPUT_LENGTH_DEFAULT,
    TRANSLATION_MAX_INPUT_LENGTH_DEFAULT,
  );
}

export function translationMonthlyCharLimit(): number {
  return positiveInt(
    process.env.TRANSLATION_MONTHLY_CHAR_LIMIT,
    TRANSLATION_MONTHLY_CHAR_LIMIT_DEFAULT,
  );
}

export function translationDailyUserCharLimit(): number {
  return positiveInt(
    process.env.TRANSLATION_DAILY_USER_CHAR_LIMIT,
    TRANSLATION_DAILY_USER_CHAR_LIMIT_DEFAULT,
  );
}

export function karaokeTranslateDailyCharLimit(): number {
  return positiveInt(
    process.env.KARAOKE_TRANSLATE_DAILY_CHAR_LIMIT,
    KARAOKE_TRANSLATE_DAILY_CHAR_LIMIT_DEFAULT,
  );
}

/** UTC calendar month — Google Cloud monthly allowances reset on the billing month. */
export function billingPeriodUtc(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function billingDayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function estimateTranslateCostUsd(googleChars: number): number {
  const billable = Math.max(0, googleChars - GOOGLE_TRANSLATE_FREE_CHARS);
  return (billable / 1_000_000) * GOOGLE_TRANSLATE_USD_PER_MILLION;
}
