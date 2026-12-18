/**
 * Merge auto-translate results into My Karaoke lines (line EN + per-word glosses).
 */

import { splitWords } from "./lyrics";
import type { MyKaraokeLine } from "./types";

export type TranslatedLineIn = {
  /** Index into the request lines array */
  i: number;
  translationEn: string;
  /** One short gloss per VI word (same length as splitWords(textVi)) */
  glosses: string[];
};

export function applyTranslatedLines(
  lines: MyKaraokeLine[],
  translated: TranslatedLineIn[],
  opts?: { overwriteManual?: boolean },
): { lines: MyKaraokeLine[]; filled: number } {
  const overwrite = opts?.overwriteManual === true;
  const byIndex = new Map(translated.map((t) => [t.i, t]));
  let filled = 0;
  const next = lines.map((line, i) => {
    const hit = byIndex.get(i);
    if (!hit) return line;
    const hasManual = line.translationSource === "manual" && line.textEn.trim();
    if (hasManual && !overwrite) {
      // Still fill missing glosses if empty
      if (line.wordGlosses?.length) return line;
      const glosses = normalizeGlosses(line.textVi, hit.glosses);
      if (!glosses.length) return line;
      filled += 1;
      return { ...line, wordGlosses: glosses };
    }
    const glosses = normalizeGlosses(line.textVi, hit.glosses);
    const textEn = hit.translationEn.trim() || line.textEn;
    if (!textEn && !glosses.length) return line;
    filled += 1;
    return {
      ...line,
      textEn,
      translationSource: textEn ? ("machine" as const) : line.translationSource,
      wordGlosses: glosses.length ? glosses : line.wordGlosses,
    };
  });
  return { lines: next, filled };
}

export function normalizeGlosses(textVi: string, glosses: string[]): string[] {
  const vi = splitWords(textVi);
  if (!vi.length) return [];
  const cleaned = glosses.map((g) => String(g || "").trim()).filter((_, i) => i < vi.length);
  while (cleaned.length < vi.length) cleaned.push("");
  return cleaned.slice(0, vi.length);
}

/** Lines that still need EN and/or glosses. */
export function linesNeedingTranslate(lines: MyKaraokeLine[]): number[] {
  return lines
    .map((l, i) => {
      const vi = splitWords(l.textVi);
      const needsEn = !l.textEn.trim();
      const needsGloss =
        vi.length > 0 && (!l.wordGlosses || l.wordGlosses.filter(Boolean).length < vi.length);
      return needsEn || needsGloss ? i : -1;
    })
    .filter((i) => i >= 0);
}
