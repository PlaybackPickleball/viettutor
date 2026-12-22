/**
 * Imported My Karaoke line translation.
 * Line English comes from the same Google adapter as Quick Translate.
 * Word and phrase glosses are looked up or translated separately.
 * Unknown spans stay blank — glosses are never invented from the line translation.
 */

import { googleTranslateConfigured, translateWithGoogle } from "@/lib/quickTranslate/googleTranslate";
import { dictionaryPhraseGlosses } from "./dictionaryGlosses";
import { validatePhraseGlosses } from "./glossAlign";
import { knownPhraseSpans } from "./phraseSpans";
import type { MyKaraokePhraseGloss } from "./types";

const MAX_GLOSS_CHARS = 80;
const GLOSS_CONCURRENCY = 4;

export type ImportedTranslateLine = {
  lineId: string;
  textVi: string;
  tokens: string[];
};

export type ImportedTranslatedLine = {
  lineId: string;
  translationEn: string;
  glosses: MyKaraokePhraseGloss[];
  phraseGlosses: MyKaraokePhraseGloss[];
  wordGlosses?: string[];
  phraseMeanings: { start: number; end: number; text: string; meaning: string }[];
};

export type ImportedTranslateFailure = {
  ok: false;
  code: "missing_key" | "invalid_key" | "quota" | "timeout" | "unavailable" | "bad_response";
  retryable: boolean;
};

export type TranslateCharBudget = {
  reserve: (chars: number) => Promise<boolean>;
  release: (chars: number) => Promise<void>;
};

function normalizeKey(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").trim();
}

function stripEdgePunct(token: string): string {
  return token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

function glossQuery(tokens: string[], start: number, end: number): string {
  const raw = tokens.slice(start, end + 1).join(" ");
  const cleaned = tokens
    .slice(start, end + 1)
    .map(stripEdgePunct)
    .filter(Boolean)
    .join(" ");
  return cleaned || raw;
}

function coveredIndexes(glosses: MyKaraokePhraseGloss[]): Set<number> {
  const covered = new Set<number>();
  for (const gloss of glosses) {
    for (let i = gloss.start; i <= gloss.end; i++) covered.add(i);
  }
  return covered;
}

function wordGlossesIfComplete(
  tokenCount: number,
  glosses: MyKaraokePhraseGloss[],
): string[] | undefined {
  const words = new Array<string>(tokenCount).fill("");
  for (const gloss of glosses) {
    for (let i = gloss.start; i <= gloss.end; i++) words[i] = gloss.textEn;
  }
  return words.every(Boolean) ? words : undefined;
}

async function mapPool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await fn(items[index]!);
    }
  }
  const workers = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return out;
}

export function importedTranslateConfigured(): boolean {
  return googleTranslateConfigured();
}

async function translateWithinBudget(
  text: string,
  fetchImpl: typeof fetch | undefined,
  budget: TranslateCharBudget | undefined,
) {
  const chars = Math.max(1, text.length);
  if (budget && !(await budget.reserve(chars))) {
    return { ok: false as const, code: "quota" as const, retryable: true };
  }
  const result = await translateWithGoogle({
    text,
    source: "vi",
    target: "en",
    fetchImpl,
  });
  if (!result.ok && budget) await budget.release(chars).catch(() => undefined);
  return result;
}

export async function translateImportedLines(
  lines: ImportedTranslateLine[],
  fetchImpl?: typeof fetch,
  budget?: TranslateCharBudget,
): Promise<
  | { ok: true; translated: ImportedTranslatedLine[]; unfinished: string[] }
  | ImportedTranslateFailure
> {
  if (!importedTranslateConfigured()) {
    return { ok: false, code: "missing_key", retryable: false };
  }

  const lineCache = new Map<string, string>();
  const glossCache = new Map<string, string>();
  let hardFailure: ImportedTranslateFailure | null = null;

  const uniqueLines = [...new Set(lines.map((line) => normalizeKey(line.textVi)))];
  const lineResults = await mapPool(uniqueLines, GLOSS_CONCURRENCY, async (text) => {
    const result = await translateWithinBudget(text, fetchImpl, budget);
    return { text, result };
  });

  for (const row of lineResults) {
    if (row.result.ok) {
      lineCache.set(row.text, row.result.translation);
      continue;
    }
    if (!row.result.retryable || !hardFailure) {
      hardFailure = {
        ok: false,
        code: row.result.code === "quota" ? "quota" : row.result.code,
        retryable: row.result.retryable,
      };
    }
  }

  if (!lineCache.size && hardFailure) return hardFailure;

  const glossJobs = new Map<string, string>();
  const planned = lines.map((line) => {
    const dictionary = dictionaryPhraseGlosses(line.textVi, line.tokens);
    const covered = coveredIndexes(dictionary);
    const spans = knownPhraseSpans(line.textVi, line.tokens);
    const missing: { start: number; end: number; query: string }[] = [];
    let index = 0;
    while (index < line.tokens.length) {
      if (covered.has(index)) {
        index += 1;
        continue;
      }
      const span = spans.find((item) => item.start === index) ?? { start: index, end: index };
      const query = glossQuery(line.tokens, span.start, span.end);
      if (query) {
        missing.push({ start: span.start, end: span.end, query });
        glossJobs.set(normalizeKey(query), query);
      }
      index = span.end + 1;
    }
    return { line, dictionary, missing };
  });

  const glossResults = await mapPool([...glossJobs.values()], GLOSS_CONCURRENCY, async (query) => {
    const result = await translateWithinBudget(query, fetchImpl, budget);
    return { query, result };
  });
  for (const row of glossResults) {
    if (!row.result.ok) continue;
    const gloss = row.result.translation.replace(/\s+/g, " ").trim().slice(0, MAX_GLOSS_CHARS);
    if (gloss) glossCache.set(normalizeKey(row.query), gloss);
  }

  const translated: ImportedTranslatedLine[] = [];
  const unfinished: string[] = [];
  for (const plan of planned) {
    const translationEn = lineCache.get(normalizeKey(plan.line.textVi)) ?? "";
    if (!translationEn) {
      unfinished.push(plan.line.lineId);
      continue;
    }
    const generated: MyKaraokePhraseGloss[] = [];
    for (const span of plan.missing) {
      const meaning = glossCache.get(normalizeKey(span.query)) ?? "";
      if (!meaning) continue;
      generated.push({ start: span.start, end: span.end, textEn: meaning });
    }
    const glosses = validatePhraseGlosses(plan.line.tokens.length, [
      ...plan.dictionary,
      ...generated,
    ]);
    const wordGlosses = wordGlossesIfComplete(plan.line.tokens.length, glosses);
    translated.push({
      lineId: plan.line.lineId,
      translationEn,
      glosses,
      phraseGlosses: glosses,
      wordGlosses,
      phraseMeanings: glosses
        .filter((gloss) => gloss.end > gloss.start)
        .map((gloss) => ({
          start: gloss.start,
          end: gloss.end,
          text: plan.line.tokens.slice(gloss.start, gloss.end + 1).join(" "),
          meaning: gloss.textEn,
        })),
    });
  }

  if (!translated.length) {
    return hardFailure ?? { ok: false, code: "unavailable", retryable: true };
  }
  return { ok: true, translated, unfinished };
}
