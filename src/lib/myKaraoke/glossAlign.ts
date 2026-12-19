/**
 * Tokenize imported Vietnamese lyrics and validate gloss indexes.
 * Never guess alignment — invalid spans are dropped.
 */

import type { MyKaraokeLine, MyKaraokePhraseGloss } from "./types";
import { displayWordsForLine, splitWords } from "./lyrics";

/** Original imported tokens: accents and punctuation stay attached. */
export function lyricTokensForLine(line: MyKaraokeLine): string[] {
  const timed = displayWordsForLine(line);
  if (timed.length) return timed.map((w) => w.text);
  return splitWords(line.textVi);
}

export function lyricTokensFromText(textVi: string): string[] {
  return splitWords(textVi);
}

function asInt(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const n = Math.floor(v);
  return n === v ? n : null;
}

/**
 * Keep only glosses whose indexes point at real tokens on this line.
 * Overlaps and out-of-range spans are discarded — never remapped by guessing.
 */
export function validatePhraseGlosses(
  tokenCount: number,
  raw: unknown,
): MyKaraokePhraseGloss[] {
  if (!Array.isArray(raw) || tokenCount <= 0) return [];
  const parsed: MyKaraokePhraseGloss[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const rec = row as { start?: unknown; end?: unknown; textEn?: unknown };
    const start = asInt(rec.start);
    const end = asInt(rec.end);
    const textEn = typeof rec.textEn === "string" ? rec.textEn.trim() : "";
    if (start == null || end == null || !textEn) continue;
    if (start < 0 || end < start || end >= tokenCount) continue;
    parsed.push({ start, end, textEn });
  }
  parsed.sort((a, b) => a.start - b.start || a.end - b.end);
  const kept: MyKaraokePhraseGloss[] = [];
  let cursor = 0;
  for (const g of parsed) {
    if (g.start < cursor) continue;
    kept.push(g);
    cursor = g.end + 1;
  }
  return kept;
}

/** Older songs stored one gloss per space-separated token. */
export function phraseGlossesFromWordGlosses(
  wordGlosses: string[] | undefined,
  tokenCount: number,
): MyKaraokePhraseGloss[] {
  if (!wordGlosses?.length || tokenCount <= 0) return [];
  const raw = wordGlosses.slice(0, tokenCount).map((textEn, i) => ({
    start: i,
    end: i,
    textEn,
  }));
  return validatePhraseGlosses(tokenCount, raw);
}

export function linePhraseGlosses(line: MyKaraokeLine): MyKaraokePhraseGloss[] {
  const tokens = lyricTokensForLine(line);
  if (line.phraseGlosses?.length) {
    return validatePhraseGlosses(tokens.length, line.phraseGlosses);
  }
  return phraseGlossesFromWordGlosses(line.wordGlosses, tokens.length);
}

export function glossForTokenIndex(
  glosses: MyKaraokePhraseGloss[],
  index: number,
): MyKaraokePhraseGloss | null {
  return glosses.find((g) => index >= g.start && index <= g.end) ?? null;
}

export function phraseTextForGloss(tokens: string[], gloss: MyKaraokePhraseGloss): string {
  return tokens.slice(gloss.start, gloss.end + 1).join(" ");
}

/** Dictionary spans must not overlap already accepted glosses. */
export function mergeGlossGaps(
  tokenCount: number,
  primary: MyKaraokePhraseGloss[],
  fallback: MyKaraokePhraseGloss[],
): MyKaraokePhraseGloss[] {
  const used = new Array<boolean>(tokenCount).fill(false);
  const out: MyKaraokePhraseGloss[] = [];
  for (const g of validatePhraseGlosses(tokenCount, primary)) {
    out.push(g);
    for (let i = g.start; i <= g.end; i++) used[i] = true;
  }
  for (const g of validatePhraseGlosses(tokenCount, fallback)) {
    let overlap = false;
    for (let i = g.start; i <= g.end; i++) {
      if (used[i]) overlap = true;
    }
    if (overlap) continue;
    out.push(g);
    for (let i = g.start; i <= g.end; i++) used[i] = true;
  }
  return validatePhraseGlosses(tokenCount, out);
}
