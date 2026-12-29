import { phraseKey } from "./lessons";

/** True when the typed or spoken attempt matches the target phrase closely enough to count. */
export function phraseMatches(attempt: string, target: string): boolean {
  const a = phraseKey(attempt);
  const t = phraseKey(target);
  if (!a || !t) return false;
  if (a === t) return true;
  const strip = (s: string) => s.replace(/[.,!?…'"“”]/g, "").replace(/\s+/g, " ").trim();
  return strip(a) === strip(t);
}

export type PracticeTry = { attempt: string; ok: boolean; retried: boolean };
