import { lineHasDisplayEnglish, linesNeedingTranslate } from "./applyTranslate";
import type { MyKaraokeLine } from "./types";

function norm(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("vi");
}

/** Neighboring lyric text. Pronouns depend on who is singing, so context must match. */
export function lineContextKey(lines: Pick<MyKaraokeLine, "textVi">[], index: number): string {
  const before = index > 0 ? norm(lines[index - 1]!.textVi) : "";
  const after = index < lines.length - 1 ? norm(lines[index + 1]!.textVi) : "";
  return `${before}\n${norm(lines[index]!.textVi)}\n${after}`;
}

/**
 * Copy a finished translation onto a later identical line when the surrounding
 * lines match. Different neighbors stay untranslated so the API can read context.
 */
export function reuseEquivalentChoruses(lines: MyKaraokeLine[]): {
  lines: MyKaraokeLine[];
  reused: number;
} {
  const donors = new Map<string, MyKaraokeLine>();
  lines.forEach((line, index) => {
    if (!lineHasDisplayEnglish(line) || !line.phraseGlosses?.length) return;
    const key = lineContextKey(lines, index);
    if (!donors.has(key)) donors.set(key, line);
  });

  let reused = 0;
  const next = lines.map((line, index) => {
    if (lineHasDisplayEnglish(line) && line.phraseGlosses?.length) return line;
    if (line.translationSource === "manual" && line.textEn.trim()) return line;
    const donor = donors.get(lineContextKey(lines, index));
    if (!donor || donor.id === line.id) return line;
    reused += 1;
    return {
      ...line,
      textEn: donor.textEn,
      translationSource: "machine" as const,
      phraseGlosses: donor.phraseGlosses?.map((g) => ({ ...g })),
      wordGlosses: undefined,
    };
  });
  return { lines: next, reused };
}

export function unfinishedLineIndexes(lines: MyKaraokeLine[]): number[] {
  return linesNeedingTranslate(lines);
}
