/**
 * Adapt private My Karaoke songs into the catalog KaraokeSong shape so we can
 * reuse BilingualKaraokeStage / KaraokeWord (progressive fill + glosses).
 */

import type { KaraokeSong, LyricLine, LyricToken, ToneLabel } from "@/lib/karaoke/types";
import { secToMs } from "@/lib/karaoke/types";
import { lineHasDisplayEnglish } from "./applyTranslate";
import { linePhraseGlosses, lyricTokensForLine } from "./glossAlign";
import { displayWordsForLine } from "./lyrics";
import { knownPhraseSpans } from "./phraseSpans";
import type { MyKaraokeSongMeta } from "./types";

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
 * Imported songs no longer auto-apply this — translations come from the
 * Translate action with validated indexes.
 */
export function parallelGlossHints(textVi: string, textEn: string): string[] {
  const vi = textVi
    .normalize("NFC")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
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
  const lines: LyricLine[] = song.lines.map((line, displayOrder) => {
    const timedWords = displayWordsForLine(line);
    const tokensText = lyricTokensForLine(line);
    const showLineEnglish = lineHasDisplayEnglish(line);
    const glosses = showLineEnglish ? linePhraseGlosses(line) : [];
    const wordGlosses =
      showLineEnglish &&
      line.wordGlosses?.length === tokensText.length &&
      line.wordGlosses.every((g) => g.trim())
        ? line.wordGlosses
        : null;
    const groupSpans = glosses.length
      ? glosses.map((g) => ({ start: g.start, end: g.end }))
      : knownPhraseSpans(line.textVi, tokensText);
    const glossAt = new Map<number, { textEn: string; groupId?: string }>();
    if (wordGlosses) {
      for (let i = 0; i < wordGlosses.length; i++) {
        glossAt.set(i, { textEn: wordGlosses[i]!.trim() });
      }
    } else {
      for (const g of glosses) {
        const groupId = g.end > g.start ? `${line.id}-pg-${g.start}-${g.end}` : undefined;
        for (let i = g.start; i <= g.end; i++) {
          glossAt.set(i, { textEn: g.textEn, groupId });
        }
      }
    }
    for (const span of groupSpans) {
      if (span.end <= span.start) continue;
      const groupId = `${line.id}-pg-${span.start}-${span.end}`;
      for (let i = span.start; i <= span.end; i++) {
        const prev = glossAt.get(i);
        glossAt.set(i, { textEn: prev?.textEn ?? "", groupId: prev?.groupId ?? groupId });
      }
    }

    const hasLineClock = line.start != null && line.end != null;
    const tokens: LyricToken[] = tokensText.map((text, i) => {
      const timed = timedWords[i];
      const startMs = timed ? secToMs(timed.start) : hasLineClock ? secToMs(line.start as number) : 0;
      const endMs = timed ? secToMs(timed.end) : hasLineClock ? secToMs(line.end as number) : 0;
      const gloss = glossAt.get(i);
      return {
        id: timed?.id ?? `${line.id}-dw-${i}`,
        lineId: line.id,
        text,
        startMs,
        endMs,
        contextualEnglish: gloss?.textEn ?? "",
        phraseGroupId: gloss?.groupId,
        toneMetadata: { label: toneFor(text) },
      };
    });
    return {
      id: line.id,
      songId: song.id,
      textVi: line.textVi,
      translationEn: showLineEnglish ? line.textEn : "",
      startMs: hasLineClock ? secToMs(line.start as number) : 0,
      endMs: hasLineClock ? secToMs(line.end as number) : 0,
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
    globalOffsetMs: song.lyricOffsetMs ?? 0,
  };
}
