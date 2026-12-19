/**
 * Map catalog forced-align output into My Karaoke line/word clocks.
 */

import type { AlignResultIn } from "@/lib/karaoke/buildSong";
import type { KaraokeSong } from "@/lib/karaoke/types";
import type { MyKaraokeLine, MyKaraokeTranslationSource } from "./types";

function pickPrev(
  previous: MyKaraokeLine[] | undefined,
  textVi: string,
  index: number,
): MyKaraokeLine | undefined {
  if (!previous?.length) return undefined;
  return previous.find((l) => l.textVi === textVi) ?? previous[index];
}

function translationSourceFor(
  prev: MyKaraokeLine | undefined,
  hasEn: boolean,
): MyKaraokeTranslationSource {
  if (prev?.translationSource) return prev.translationSource;
  return hasEn ? "manual" : "none";
}

/** From KaraokeSong produced by buildKaraokeSongFromAlign / runForcedAlignmentJob. */
export function alignSongToMyKaraokeLines(
  song: KaraokeSong,
  previous?: MyKaraokeLine[],
): MyKaraokeLine[] {
  const rows: MyKaraokeLine[] = song.lines.map((line, i) => {
    const prev = pickPrev(previous, line.textVi, i);
    const start = line.startMs / 1000;
    const end = line.endMs / 1000;
    const textEn = prev?.textEn || line.translationEn || "";
    return {
      id: prev?.id ?? line.id,
      textVi: line.textVi,
      textEn,
      translationSource: translationSourceFor(prev, Boolean(textEn)),
      wordGlosses: prev?.wordGlosses,
      phraseGlosses: prev?.phraseGlosses,
      start,
      end: Math.max(start + 0.05, end),
      words: line.tokens.map((t, j) => ({
        id: prev?.words?.[j]?.id ?? t.id,
        text: t.text,
        start: t.startMs / 1000,
        end: Math.max(t.startMs / 1000 + 0.04, t.endMs / 1000),
      })),
    };
  });
  return rows;
}

/** From raw scripts/karaoke_align.py JSON (seconds). */
export function alignRawToMyKaraokeLines(
  align: AlignResultIn,
  previous?: MyKaraokeLine[],
): MyKaraokeLine[] {
  const rows: MyKaraokeLine[] = align.lines.map((ln, i) => {
    const prev = pickPrev(previous, ln.textVi, i);
    const start = ln.tokens[0]?.start ?? ln.start;
    const end = ln.tokens[ln.tokens.length - 1]?.end ?? ln.end;
    const textEn = prev?.textEn || ln.translationEn || "";
    return {
      id: prev?.id ?? `l${i}`,
      textVi: ln.textVi,
      textEn,
      translationSource: translationSourceFor(prev, Boolean(textEn)),
      wordGlosses: prev?.wordGlosses,
      phraseGlosses: prev?.phraseGlosses,
      start,
      end: Math.max(start + 0.05, end),
      words: ln.tokens.map((t, j) => ({
        id: prev?.words?.[j]?.id ?? `${prev?.id ?? `l${i}`}-w${j}`,
        text: t.text,
        start: t.start,
        end: Math.max(t.start + 0.04, t.end),
      })),
    };
  });
  return rows;
}
