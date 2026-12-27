/** The one read path for word glosses on an imported line, new or already saved. */

import { contextualPhraseGlosses, glossAgreesWithLine } from "./contextGlosses";
import { linePhraseGlosses, lyricTokensForLine, phraseGlossesFromWordGlosses } from "./glossAlign";
import type { MyKaraokeLine, MyKaraokePhraseGloss } from "./types";

export function displayGlossesForLine(line: MyKaraokeLine): MyKaraokePhraseGloss[] {
  const tokens = lyricTokensForLine(line);
  const context = { textVi: line.textVi, textEn: line.textEn, tokens };
  const perWord =
    line.wordGlosses?.length === tokens.length && line.wordGlosses.every((g) => g.trim())
      ? phraseGlossesFromWordGlosses(line.wordGlosses, tokens.length)
      : null;
  const phrases = linePhraseGlosses(line);
  const samePerWord =
    perWord &&
    phrases.length > 0 &&
    phrases.every((g) => perWord.slice(g.start, g.end + 1).every((w) => w.textEn === g.textEn));
  return contextualPhraseGlosses(context, perWord && !samePerWord ? perWord : phrases);
}

/** A saved phrase meaning around one word, only when the line's own English backs it up. */
export function phraseMeaningAt(line: MyKaraokeLine, index: number): { text: string; meaning: string } | null {
  const phrase = line.phraseMeanings?.find((p) => p.end > p.start && index >= p.start && index <= p.end);
  return phrase && glossAgreesWithLine(phrase.meaning, line.textEn) ? phrase : null;
}
