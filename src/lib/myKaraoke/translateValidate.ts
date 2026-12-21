/**
 * Validate AI lyric translations against locally tokenized lines.
 * The model may only fill meanings. Original text, order, and timestamps stay local.
 */

import { glossesCoverTokens } from "./translateCoverage";
import { validatePhraseGlosses } from "./glossAlign";
import type { MyKaraokePhraseGloss } from "./types";

export const MAX_TRANSLATION_CHARS = 280;
export const MAX_GLOSS_CHARS = 80;
export const MAX_CONTEXT_NOTE_CHARS = 160;

export type ValidatedWord = {
  id: number;
  meaning: string;
  context?: string;
};

export type ValidatedPhrase = {
  wordIds: number[];
  text: string;
  meaning: string;
};

export type ValidatedTranslation = {
  lineId: string;
  translationEn: string;
  words: ValidatedWord[];
  phrases: ValidatedPhrase[];
  glosses: MyKaraokePhraseGloss[];
  wordGlosses: string[];
  wordContexts: string[];
};

type TokenLine = {
  lineId: string;
  tokens: string[];
};

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function asId(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return value;
}

/** Reject a model reply that tries to rewrite the original lyric or its clocks. */
export function modelTriedToRewrite(row: Record<string, unknown>): boolean {
  return (
    "original" in row ||
    "textVi" in row ||
    "tokens" in row ||
    "startTimeMs" in row ||
    "endTimeMs" in row ||
    "startMs" in row ||
    "endMs" in row ||
    "start" in row ||
    "end" in row
  );
}

function glossesFromWordsAndPhrases(
  tokenCount: number,
  wordGlosses: string[],
  phrases: ValidatedPhrase[],
): MyKaraokePhraseGloss[] {
  const covered = new Array<boolean>(tokenCount).fill(false);
  const glosses: MyKaraokePhraseGloss[] = [];
  const spans = [...phrases].sort((a, b) => a.wordIds[0]! - b.wordIds[0]!);
  for (const phrase of spans) {
    const start = phrase.wordIds[0]!;
    const end = phrase.wordIds[phrase.wordIds.length - 1]!;
    if (phrase.wordIds.some((id, i) => id !== start + i)) continue;
    if (start < 0 || end >= tokenCount) continue;
    if (phrase.wordIds.some((id) => covered[id])) continue;
    for (const id of phrase.wordIds) covered[id] = true;
    glosses.push({ start, end, textEn: phrase.meaning });
  }
  for (let i = 0; i < tokenCount; i++) {
    if (covered[i]) continue;
    const meaning = wordGlosses[i]?.trim() ?? "";
    if (!meaning) return [];
    glosses.push({ start: i, end: i, textEn: meaning });
  }
  glosses.sort((a, b) => a.start - b.start);
  return validatePhraseGlosses(tokenCount, glosses);
}

export function validateAiLine(
  line: TokenLine,
  raw: unknown,
): ValidatedTranslation | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.lineId !== "string" || row.lineId !== line.lineId) return null;
  if (modelTriedToRewrite(row)) return null;

  const translationEn = clean(row.translationEn ?? row.translation, MAX_TRANSLATION_CHARS);
  if (!translationEn) return null;

  const tokenCount = line.tokens.length;
  const wordGlosses = new Array<string>(tokenCount).fill("");
  const wordContexts = new Array<string>(tokenCount).fill("");
  const words: ValidatedWord[] = [];

  if (Array.isArray(row.words)) {
    const seen = new Set<number>();
    for (const item of row.words) {
      if (!item || typeof item !== "object") return null;
      const rec = item as Record<string, unknown>;
      const id = asId(rec.id);
      if (id == null || id < 0 || id >= tokenCount || seen.has(id)) return null;
      const meaning = clean(rec.meaning, MAX_GLOSS_CHARS);
      if (!meaning) return null;
      // AI may echo the token; it must match the locally tokenized original.
      if (typeof rec.text === "string" && rec.text.normalize("NFC").trim() !== line.tokens[id]) {
        return null;
      }
      seen.add(id);
      wordGlosses[id] = meaning;
      const context = clean(rec.context, MAX_CONTEXT_NOTE_CHARS);
      if (context) wordContexts[id] = context;
      words.push({ id, meaning, context: context || undefined });
    }
    if (seen.size !== tokenCount) return null;
  }

  const phrases: ValidatedPhrase[] = [];
  if (Array.isArray(row.phrases)) {
    for (const item of row.phrases) {
      if (!item || typeof item !== "object") return null;
      const rec = item as Record<string, unknown>;
      const ids = Array.isArray(rec.wordIds)
        ? rec.wordIds.map(asId)
        : null;
      if (!ids || ids.some((id) => id == null) || ids.length < 2) return null;
      const wordIds = ids as number[];
      if (wordIds.some((id) => id < 0 || id >= tokenCount)) return null;
      if (wordIds.some((id, i) => i > 0 && id !== wordIds[i - 1]! + 1)) return null;
      const meaning = clean(rec.meaning, MAX_GLOSS_CHARS);
      if (!meaning) return null;
      const text = wordIds.map((id) => line.tokens[id]).join(" ");
      if (typeof rec.text === "string") {
        const echoed = rec.text.normalize("NFC").replace(/\s+/g, " ").trim();
        if (echoed && echoed !== text) return null;
      }
      phrases.push({ wordIds, text, meaning });
    }
  }

  let glosses: MyKaraokePhraseGloss[] = [];
  if (wordGlosses.every(Boolean)) {
    glosses = glossesFromWordsAndPhrases(tokenCount, wordGlosses, phrases);
  } else if (Array.isArray(row.glosses)) {
    // Legacy index glosses are accepted only when they cover every token.
    glosses = validatePhraseGlosses(tokenCount, row.glosses);
  }

  if (!glossesCoverTokens(tokenCount, glosses)) return null;

  if (!wordGlosses.every(Boolean)) {
    for (const gloss of glosses) {
      for (let i = gloss.start; i <= gloss.end; i++) {
        wordGlosses[i] = gloss.textEn;
      }
    }
  }

  return {
    lineId: line.lineId,
    translationEn,
    words: words.length ? words : wordGlosses.map((meaning, id) => ({ id, meaning })),
    phrases,
    glosses,
    wordGlosses,
    wordContexts,
  };
}
