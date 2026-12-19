/**
 * Local lesson-dictionary glosses for imported lyrics.
 * Longest known phrase wins. Unknown spans stay blank — never invent a gloss.
 */

import { lookupLocal } from "@/lib/quickTranslate";
import type { MyKaraokePhraseGloss } from "./types";
import { lyricTokensFromText } from "./glossAlign";

const MAX_PHRASE_TOKENS = 4;
const MAX_GLOSS_CHARS = 48;

function stripEdgePunct(token: string): string {
  return token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

function lookupGloss(phrase: string): string {
  const q = phrase.trim();
  if (!q) return "";
  const hit = lookupLocal({ text: q, direction: "vi_to_en", context: "neutral" });
  if (!hit.ok || !hit.translation) return "";
  const en = hit.translation.trim();
  if (!en || en.length > MAX_GLOSS_CHARS) return "";
  // Sentence-length dictionary hits belong under the line, not as a word gloss.
  if (hit.kind === "sentence" && q.split(/\s+/).length > 3) return "";
  return en;
}

export function dictionaryLineTranslation(textVi: string): string {
  const hit = lookupLocal({
    text: textVi.trim(),
    direction: "vi_to_en",
    context: "neutral",
  });
  return hit.ok && hit.translation ? hit.translation.trim() : "";
}

/** Longest dictionary phrase match over original tokens. Unknown tokens omitted. */
export function dictionaryPhraseGlosses(textVi: string, tokens?: string[]): MyKaraokePhraseGloss[] {
  const toks = tokens?.length ? tokens : lyricTokensFromText(textVi);
  const out: MyKaraokePhraseGloss[] = [];
  let i = 0;
  while (i < toks.length) {
    let matched = false;
    const maxLen = Math.min(MAX_PHRASE_TOKENS, toks.length - i);
    for (let len = maxLen; len >= 1; len--) {
      const slice = toks.slice(i, i + len);
      const raw = slice.join(" ");
      const cleaned = slice.map(stripEdgePunct).filter(Boolean).join(" ");
      const gloss = lookupGloss(raw) || (cleaned !== raw ? lookupGloss(cleaned) : "");
      if (!gloss) continue;
      out.push({ start: i, end: i + len - 1, textEn: gloss });
      i += len;
      matched = true;
      break;
    }
    if (!matched) i += 1;
  }
  return out;
}
