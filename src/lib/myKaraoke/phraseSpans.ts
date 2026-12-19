/**
 * Known multi-syllable Vietnamese spans for wrap and tap grouping.
 * These indexes group original tokens. They do not invent English glosses.
 */

import { listPackWords } from "@/lib/vocabulary/catalog";
import { lyricTokensFromText } from "./glossAlign";
import { dictionaryPhraseGlosses } from "./dictionaryGlosses";

const MAX_PHRASE_TOKENS = 4;

/** High-frequency compounds that are one word even when written with a space. */
const EXTRA_COMPOUNDS = [
  "bây giờ",
  "cảm ơn",
  "xin chào",
  "tạm biệt",
  "làm ơn",
  "tiếng việt",
  "bao nhiêu",
  "thế nào",
  "như thế",
];

export type PhraseSpan = { start: number; end: number };

function stripEdgePunct(token: string): string {
  return token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

function tokenKey(token: string): string {
  return stripEdgePunct(token).normalize("NFC").toLocaleLowerCase("vi");
}

const compoundKeys = (() => {
  let keys: Set<string> | null = null;
  return () => {
    if (keys) return keys;
    keys = new Set<string>();
    for (const phrase of EXTRA_COMPOUNDS) keys.add(phrase);
    for (const word of listPackWords()) {
      const vi = word.vi.normalize("NFC").trim().toLocaleLowerCase("vi");
      if (vi.includes(" ")) keys.add(vi);
    }
    return keys;
  };
})();

/** Longest known multi-syllable match. Unknown spans stay one token each. */
export function knownPhraseSpans(textVi: string, tokens?: string[]): PhraseSpan[] {
  const toks = tokens?.length ? tokens : lyricTokensFromText(textVi);
  const dictMulti = dictionaryPhraseGlosses(textVi, toks).filter((g) => g.end > g.start);
  const dictCovered = new Set<number>();
  for (const g of dictMulti) {
    for (let i = g.start; i <= g.end; i++) dictCovered.add(i);
  }

  const out: PhraseSpan[] = dictMulti.map((g) => ({ start: g.start, end: g.end }));
  let i = 0;
  while (i < toks.length) {
    if (dictCovered.has(i)) {
      i += 1;
      continue;
    }
    let matched = false;
    const maxLen = Math.min(MAX_PHRASE_TOKENS, toks.length - i);
    for (let len = maxLen; len >= 2; len--) {
      if ([...Array(len).keys()].some((offset) => dictCovered.has(i + offset))) continue;
      const key = toks
        .slice(i, i + len)
        .map(tokenKey)
        .filter(Boolean)
        .join(" ");
      if (!compoundKeys().has(key)) continue;
      out.push({ start: i, end: i + len - 1 });
      i += len;
      matched = true;
      break;
    }
    if (!matched) i += 1;
  }
  out.sort((a, b) => a.start - b.start || a.end - b.end);
  return out;
}

export function spanForTokenIndex(spans: PhraseSpan[], index: number): PhraseSpan | null {
  return spans.find((g) => index >= g.start && index <= g.end) ?? null;
}
