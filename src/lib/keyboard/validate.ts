/** Vietnamese keyboard-test grading. NFC only — never convert raw Telex. */

export function normalizeTypedVi(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/g, " ");
}

/** Composed and decomposed spellings match; tone and vowel marks stay distinct. */
export function answersMatchVi(typed: string, expected: string): boolean {
  return normalizeTypedVi(typed) === normalizeTypedVi(expected);
}

/**
 * True when the learner typed the Telex keystrokes as plain letters
 * instead of the Vietnamese result (for example "chaof" instead of "chào").
 */
export function isRawTelexAttempt(typed: string, telex: string, expected: string): boolean {
  const got = normalizeTypedVi(typed).toLocaleLowerCase("vi");
  const raw = telex.trim().toLocaleLowerCase("vi");
  if (!got || got !== raw) return false;
  return !answersMatchVi(typed, expected);
}

export const RAW_TELEX_HINT =
  "It looks like your Vietnamese keyboard may not be active. Switch to Vietnamese Telex and try again.";
