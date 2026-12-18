/**
 * Adapt private My Karaoke songs into the catalog KaraokeSong shape so we can
 * reuse BilingualKaraokeStage / KaraokeWord (progressive fill + glosses).
 */

import type { KaraokeSong, LyricLine, LyricToken } from "@/lib/karaoke/types";
import { secToMs } from "@/lib/karaoke/types";
import { displayWordsForLine } from "./lyrics";
import type { MyKaraokeSongMeta } from "./types";
import { lookupWordMeaning } from "./voice";

export function myKaraokeToKaraokeSong(
  song: MyKaraokeSongMeta,
  audioUrl: string,
): KaraokeSong {
  const timed = song.lines.filter((l) => l.start != null && l.end != null);
  const lines: LyricLine[] = timed.map((line, displayOrder) => {
    const words = displayWordsForLine(line);
    const tokens: LyricToken[] = words.map((w) => {
      // Per-word gloss only — never fall back to the full-line EN (that belongs under the phrase).
      const meaning = lookupWordMeaning(w.text);
      return {
        id: w.id,
        lineId: line.id,
        text: w.text,
        startMs: secToMs(w.start),
        endMs: secToMs(w.end),
        contextualEnglish: meaning.meaningEn || "",
        toneMetadata: { label: "unknown" },
      };
    });
    return {
      id: line.id,
      songId: song.id,
      textVi: line.textVi,
      translationEn: line.textEn || "",
      startMs: secToMs(line.start as number),
      endMs: secToMs(line.end as number),
      tokens,
      displayOrder,
    };
  });

  return {
    id: song.id,
    title: song.title,
    artist: "My Karaoke",
    language: "vi",
    audioUrl,
    durationMs: secToMs(song.durationSec || 0),
    lines,
    translations: [],
    reviews: [],
    publishStatus: "approved",
  };
}
