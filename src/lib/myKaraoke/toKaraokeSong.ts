/**
 * Adapt private My Karaoke songs into the catalog KaraokeSong shape so we can
 * reuse BilingualKaraokeStage / KaraokeWord (progressive fill + glosses).
 */

import type { KaraokeSong, LyricLine, LyricToken, ToneLabel } from "@/lib/karaoke/types";
import { secToMs } from "@/lib/karaoke/types";
import { displayWordsForLine, splitWords } from "./lyrics";
import type { MyKaraokeSongMeta } from "./types";
import { lookupWordMeaning } from "./voice";

function toneFor(word: string): ToneLabel {
  if (/[àằầèềìòồờùừỳ]/i.test(word)) return "huyền";
  if (/[áắấéếíóốớúứý]/i.test(word)) return "sắc";
  if (/[ảẳẩẻểỉỏổởủửỷ]/i.test(word)) return "hỏi";
  if (/[ãẵẫẽễĩõỗỡũữỹ]/i.test(word)) return "ngã";
  if (/[ạặậẹệịọộợụựỵ]/i.test(word)) return "nặng";
  return "ngang";
}

/**
 * When the learner pastes EN with the same token count as VI, treat those as
 * per-word glosses (never use a longer full-sentence EN as every gloss).
 */
export function parallelGlossHints(textVi: string, textEn: string): string[] {
  const vi = splitWords(textVi);
  const en = textEn
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-zÀ-ỹ]+|[^A-Za-zÀ-ỹ]+$/gi, ""))
    .filter(Boolean);
  if (!vi.length || vi.length !== en.length) return [];
  return en;
}

export function myKaraokeToKaraokeSong(
  song: MyKaraokeSongMeta,
  audioUrl: string,
): KaraokeSong {
  const timed = song.lines.filter((l) => l.start != null && l.end != null);
  const lines: LyricLine[] = timed.map((line, displayOrder) => {
    const words = displayWordsForLine(line);
    const stored = line.wordGlosses ?? [];
    const parallel = parallelGlossHints(line.textVi, line.textEn);
    const tokens: LyricToken[] = words.map((w, i) => {
      // Per-word gloss only — never fall back to the full-line EN (that belongs under the phrase).
      const meaning = lookupWordMeaning(w.text);
      const gloss = meaning.meaningEn || stored[i] || parallel[i] || "";
      return {
        id: w.id,
        lineId: line.id,
        text: w.text,
        startMs: secToMs(w.start),
        endMs: secToMs(w.end),
        contextualEnglish: gloss,
        toneMetadata: { label: toneFor(w.text) },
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
