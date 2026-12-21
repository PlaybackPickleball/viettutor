/**
 * Merge translate results into My Karaoke lines.
 * Gloss indexes are validated against the original Vietnamese tokens — never guessed.
 */

import {
  lyricTokensForLine,
  phraseGlossesFromWordGlosses,
  validatePhraseGlosses,
} from "./glossAlign";
import { glossesCoverTokens } from "./translateCoverage";
import type { MyKaraokeLine, MyKaraokePhraseGloss } from "./types";

export type TranslatedGlossIn = {
  start?: unknown;
  end?: unknown;
  textEn?: unknown;
};

export type TranslatedLineIn = {
  /** Stable line id from the request */
  lineId?: string;
  /** Legacy index into the request lines array */
  i?: number;
  translationEn: string;
  /** Preferred: glosses with start/end token indexes */
  glosses?: TranslatedGlossIn[] | string[];
  phraseGlosses?: TranslatedGlossIn[];
  wordGlosses?: string[];
  wordContexts?: string[];
  phraseMeanings?: { start: number; end: number; text: string; meaning: string }[];
};

function glossesFromHit(line: MyKaraokeLine, hit: TranslatedLineIn): MyKaraokePhraseGloss[] {
  const tokens = lyricTokensForLine(line);
  if (Array.isArray(hit.phraseGlosses)) {
    return validatePhraseGlosses(tokens.length, hit.phraseGlosses);
  }
  if (Array.isArray(hit.glosses) && hit.glosses.length && typeof hit.glosses[0] === "object") {
    return validatePhraseGlosses(tokens.length, hit.glosses);
  }
  // Legacy string[] is only accepted when the caller already aligned 1:1 — still
  // treated as per-token stored data, not a guessed regrouping.
  if (Array.isArray(hit.glosses) && hit.glosses.every((g) => typeof g === "string")) {
    return phraseGlossesFromWordGlosses(hit.glosses as string[], tokens.length);
  }
  return [];
}

export function applyTranslatedLines(
  lines: MyKaraokeLine[],
  translated: TranslatedLineIn[],
  opts?: { overwriteManual?: boolean },
): { lines: MyKaraokeLine[]; filled: number } {
  const overwrite = opts?.overwriteManual === true;
  const byId = new Map<string, TranslatedLineIn>();
  const byIndex = new Map<number, TranslatedLineIn>();
  for (const t of translated) {
    if (typeof t.lineId === "string" && t.lineId) byId.set(t.lineId, t);
    if (typeof t.i === "number" && Number.isFinite(t.i)) byIndex.set(t.i, t);
  }
  let filled = 0;
  const next = lines.map((line, i) => {
    const hit = byId.get(line.id) ?? byIndex.get(i);
    if (!hit) return line;
    const glosses = glossesFromHit(line, hit);
    const hasManual = line.translationSource === "manual" && line.textEn.trim();
    if (hasManual && !overwrite) {
      if (line.phraseGlosses?.length || line.wordGlosses?.length) return line;
      if (!glosses.length) return line;
      filled += 1;
      return { ...line, phraseGlosses: glosses };
    }
    const textEn = String(hit.translationEn || "").trim() || line.textEn;
    if (!textEn && !glosses.length) return line;
    filled += 1;
    const wordGlosses =
      Array.isArray(hit.wordGlosses) && hit.wordGlosses.length === lyricTokensForLine(line).length
        ? hit.wordGlosses.map((g) => String(g || "").trim())
        : line.wordGlosses;
    return {
      ...line,
      textEn,
      translationSource: textEn
        ? line.translationSource === "manual" && !overwrite
          ? line.translationSource
          : ("machine" as const)
        : line.translationSource,
      phraseGlosses: glosses.length ? glosses : line.phraseGlosses,
      wordGlosses: wordGlosses?.every(Boolean) ? wordGlosses : line.wordGlosses,
      wordContexts: Array.isArray(hit.wordContexts) ? hit.wordContexts : line.wordContexts,
      phraseMeanings: Array.isArray(hit.phraseMeanings) ? hit.phraseMeanings : line.phraseMeanings,
    };
  });
  return { lines: next, filled };
}

/** @deprecated Prefer phrase gloss indexes; kept for unit tests of token padding. */
export function normalizeGlosses(textVi: string, glosses: string[]): string[] {
  const vi = textVi
    .normalize("NFC")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
  if (!vi.length) return [];
  const cleaned = glosses.map((g) => String(g || "").trim()).filter((_, i) => i < vi.length);
  while (cleaned.length < vi.length) cleaned.push("");
  return cleaned.slice(0, vi.length);
}

/** Lines that still need EN and/or validated glosses. */
export function linesNeedingTranslate(lines: MyKaraokeLine[]): number[] {
  return lines
    .map((l, i) => {
      const tokens = lyricTokensForLine(l);
      const needsEn = !l.textEn.trim();
      const glosses = l.phraseGlosses?.length
        ? validatePhraseGlosses(tokens.length, l.phraseGlosses)
        : phraseGlossesFromWordGlosses(l.wordGlosses, tokens.length);
      const wordReady =
        Array.isArray(l.wordGlosses) &&
        l.wordGlosses.length === tokens.length &&
        l.wordGlosses.every((g) => g.trim());
      const needsGloss = tokens.length > 0 && !wordReady && !glossesCoverTokens(tokens.length, glosses);
      return needsEn || needsGloss ? i : -1;
    })
    .filter((i) => i >= 0);
}

export function songHasMachineEnglish(lines: MyKaraokeLine[]): boolean {
  return lines.some((l) => l.translationSource === "machine" && Boolean(l.textEn.trim()));
}

export function lineHasDisplayEnglish(line: MyKaraokeLine): boolean {
  return (
    Boolean(line.textEn.trim()) &&
    (line.translationSource === "machine" || line.translationSource === "manual")
  );
}

export function songHasAnyEnglish(lines: MyKaraokeLine[]): boolean {
  return lines.some((l) => lineHasDisplayEnglish(l));
}

/** Drop leftover dictionary glosses from a failed or partial translate. Keep original lyrics. */
export function stripIncompleteEnglish(lines: MyKaraokeLine[]): MyKaraokeLine[] {
  return lines.map((line) => {
    if (lineHasDisplayEnglish(line)) return line;
    if (
      !line.textEn.trim() &&
      !line.phraseGlosses?.length &&
      !line.wordGlosses?.length &&
      line.translationSource === "none"
    ) {
      return line;
    }
    return {
      ...line,
      textEn: line.translationSource === "manual" ? line.textEn : "",
      translationSource: line.translationSource === "manual" && line.textEn.trim() ? "manual" : "none",
      phraseGlosses: undefined,
      wordGlosses: undefined,
      wordContexts: undefined,
      phraseMeanings: undefined,
    };
  });
}
