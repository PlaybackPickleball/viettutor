import type { KaraokeSong, LyricLine } from "./types";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";

/**
 * One tap. Shifts are in milliseconds: negative = lyrics earlier, positive = later.
 * They are applied at playback, so saved lyric times never change.
 */
export const LYRIC_SYNC_STEP_MS = 250;

/** Sentence for a shift: "Lyrics 0.25s earlier", or "0.25s earlier" with an empty subject. */
export function formatLyricShift(adjustMs: number, subject = "Lyrics "): string {
  const rounded = Math.round(adjustMs);
  if (!rounded) return subject ? `${subject}on time` : "On time";
  const seconds = (Math.abs(rounded) / 1000).toFixed(2);
  return `${subject}${seconds}s ${rounded < 0 ? "earlier" : "later"}`;
}

/** Imported songs store a positive offset when lyrics highlight earlier. */
export function importedOffsetToAdjustMs(lyricOffsetMs: number | undefined): number {
  return lyricOffsetMs ? -lyricOffsetMs : 0;
}

function shiftKaraokeLine(line: LyricLine, deltaMs: number): LyricLine {
  if (!deltaMs) return line;
  return {
    ...line,
    startMs: line.startMs + deltaMs,
    endMs: line.endMs + deltaMs,
    tokens: line.tokens.map((token) => ({
      ...token,
      startMs: token.startMs + deltaMs,
      endMs: token.endMs + deltaMs,
    })),
  };
}

/** Playback copy only. The source song timestamps are not rewritten. */
export function applyKaraokeLineSync(
  song: KaraokeSong,
  lineSyncMs: Record<string, number> | undefined,
): KaraokeSong {
  if (!lineSyncMs || !Object.values(lineSyncMs).some((delta) => delta)) return song;
  return {
    ...song,
    lines: song.lines.map((line) => shiftKaraokeLine(line, lineSyncMs[line.id] ?? 0)),
  };
}

function shiftMyKaraokeLine(line: MyKaraokeLine, deltaMs: number): MyKaraokeLine {
  if (!deltaMs) return line;
  const deltaSec = deltaMs / 1000;
  return {
    ...line,
    start: line.start == null ? null : line.start + deltaSec,
    end: line.end == null ? null : line.end + deltaSec,
    words: line.words?.map((word) => ({
      ...word,
      start: word.start + deltaSec,
      end: word.end + deltaSec,
    })),
  };
}

export function applyMyKaraokeLineSync(
  lines: MyKaraokeLine[],
  lineSyncMs: Record<string, number> | undefined,
): MyKaraokeLine[] {
  if (!lineSyncMs || !Object.values(lineSyncMs).some((delta) => delta)) return lines;
  return lines.map((line) => shiftMyKaraokeLine(line, lineSyncMs[line.id] ?? 0));
}

/** A repeating line keeps its place in the lyrics when they move against the music. */
export function shiftLoop(
  loop: { start: number; end: number } | null,
  deltaMs: number,
): { start: number; end: number } | null {
  if (!loop) return null;
  const start = Math.max(0, loop.start + deltaMs / 1000);
  return { start, end: Math.max(start + 0.05, loop.end + deltaMs / 1000) };
}
