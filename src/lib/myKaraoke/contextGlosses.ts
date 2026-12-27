/**
 * Decide whether a word gloss can be trusted inside its own lyric line.
 *
 * Word lookups run without a sentence, so "nha" alone comes back as "dental".
 * A gloss is shown only when one of these holds:
 *   1. it is a sentence-ending particle, read from its position in the line
 *   2. it is the lesson dictionary's own entry for that exact span
 *   3. the English line says the same thing
 * Everything else is unavailable. Nothing here invents a replacement meaning.
 */

import { dictionaryPhraseGlosses } from "./dictionaryGlosses";
import type { MyKaraokePhraseGloss } from "./types";

/** Endings that soften or colour a sentence. English has no single word for them. */
const FINAL_PARTICLES: Record<string, string> = {
  nha: "okay? (friendly ending)",
  nhé: "okay? (friendly ending)",
  nhen: "okay? (friendly ending)",
  nghen: "okay? (friendly ending)",
  hen: "okay? (friendly ending)",
  ạ: "(polite ending)",
  hả: "huh? (question ending)",
};

/** People can be called after the particle: "về nha em", "ăn cơm nha con". */
const VOCATIVES = new Set([
  "anh", "em", "chị", "con", "má", "mẹ", "ba", "bố", "cô", "chú", "bác", "ông", "bà",
  "bạn", "cưng", "ơi", "à",
]);

function clean(token: string): string {
  return token
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")
    .normalize("NFC")
    .toLocaleLowerCase("vi");
}

function endsClause(token: string): boolean {
  return /[,.!?…;:)\]”"]+$/u.test(token);
}

/** The particle meaning when this token really closes a clause, otherwise null. */
export function finalParticleGloss(tokens: string[], index: number): string | null {
  const gloss = FINAL_PARTICLES[clean(tokens[index] ?? "")];
  if (!gloss || index === 0) return null;
  for (let i = index; i < tokens.length; i++) {
    if (i > index && !VOCATIVES.has(clean(tokens[i]!))) return null;
    if (endsClause(tokens[i]!)) return gloss;
  }
  return gloss;
}

const SAME_WORD: string[][] = [
  ["i", "me", "my", "mine", "myself"],
  ["you", "your", "yours", "yourself"],
  ["he", "him", "his", "himself"],
  ["she", "her", "hers", "herself"],
  ["we", "us", "our", "ours"],
  ["they", "them", "their", "theirs"],
  ["no", "not", "never", "without", "don", "doesn", "didn", "won", "can't", "isn", "aren", "wasn"],
  ["go", "goes", "going", "went", "gone"],
  ["come", "comes", "coming", "came"],
  ["love", "loves", "loved", "loving"],
  ["say", "says", "said", "saying"],
  ["see", "sees", "saw", "seen", "seeing"],
  ["know", "knows", "knew", "known"],
  ["leave", "leaves", "left", "leaving"],
  ["forget", "forgets", "forgot", "forgotten", "forgetting"],
  ["eat", "eats", "ate", "eaten", "eating"],
  ["be", "is", "are", "am", "was", "were", "been", "being"],
  ["have", "has", "had", "having"],
];

const CANONICAL = new Map(SAME_WORD.flatMap((group) => group.map((w) => [w, group[0]!] as const)));

const FILLER = new Set(["a", "an", "the", "to", "of", "in", "on", "at", "for", "and", "or", "it", "that", "this"]);

function stem(word: string): string {
  const known = CANONICAL.get(word);
  if (known) return known;
  const base = word
    .replace(/(ies)$/, "y")
    .replace(/(ing|ed|es|s)$/, "")
    .replace(/(.)\1$/, "$1")
    .replace(/e$/, "");
  return base.length >= 2 ? base : word;
}

function englishStems(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’]/g, "'")
    .split(/[^a-z']+/)
    .flatMap((w) => (w === "can't" ? [w] : w.split("'")))
    .filter((w) => w.length > 0)
    .map(stem);
}

/** True when the line's own English carries the gloss, allowing for word endings. */
export function glossAgreesWithLine(gloss: string, lineEn: string): boolean {
  const line = new Set(englishStems(lineEn));
  const words = englishStems(gloss);
  if (!line.size || !words.length) return false;
  const content = words.filter((w) => !FILLER.has(w));
  return content.length ? content.some((w) => line.has(w)) : words.every((w) => line.has(w));
}

export type GlossContext = { textVi: string; textEn: string; tokens: string[] };

/** Token index → dictionary text for the span that covers it. */
function dictionaryByToken(line: GlossContext): Map<number, string> {
  const out = new Map<number, string>();
  for (const g of dictionaryPhraseGlosses(line.textVi, line.tokens)) {
    for (let i = g.start; i <= g.end; i++) out.set(i, g.textEn);
  }
  return out;
}

/** Keep only glosses that hold up in this line, with particles read in context. */
export function contextualPhraseGlosses(
  line: GlossContext,
  glosses: MyKaraokePhraseGloss[],
): MyKaraokePhraseGloss[] {
  const dictionary = dictionaryByToken(line);
  const kept = glosses.filter((g) => {
    if (g.start === g.end && finalParticleGloss(line.tokens, g.start)) return false;
    const fromDictionary = dictionary.get(g.start) === g.textEn && dictionary.get(g.end) === g.textEn;
    return fromDictionary || glossAgreesWithLine(g.textEn, line.textEn);
  });
  const covered = new Set<number>();
  for (const g of kept) for (let i = g.start; i <= g.end; i++) covered.add(i);
  line.tokens.forEach((_, i) => {
    const particle = covered.has(i) ? null : finalParticleGloss(line.tokens, i);
    if (particle) kept.push({ start: i, end: i, textEn: particle });
  });
  return kept.sort((a, b) => a.start - b.start);
}
