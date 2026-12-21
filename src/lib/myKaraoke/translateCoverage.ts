import { validatePhraseGlosses } from "./glossAlign";
import type { MyKaraokePhraseGloss } from "./types";

/** Every original token must belong to exactly one validated gloss. */
export function glossesCoverTokens(
  tokenCount: number,
  glosses: MyKaraokePhraseGloss[],
): boolean {
  if (tokenCount <= 0) return false;
  const valid = validatePhraseGlosses(tokenCount, glosses);
  const used = new Array<boolean>(tokenCount).fill(false);
  for (const gloss of valid) {
    if (!gloss.textEn.trim()) return false;
    for (let i = gloss.start; i <= gloss.end; i++) {
      if (used[i]) return false;
      used[i] = true;
    }
  }
  return used.every(Boolean);
}
