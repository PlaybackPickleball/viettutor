import type { KaraokeSong, LyricLine } from "./types";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";

/** One tap moves every lyric timestamp by a quarter second. */
export const LYRIC_SYNC_STEP_MS = 250;

/**
 * User adjustment in milliseconds.
 * Negative = lyrics earlier. Positive = lyrics later.
 * Original LRC / catalog timestamps stay unchanged.
 */
export function nudgeLyricAdjustMs(adjustMs: number, direction: "earlier" | "later"): number {
  const delta = direction === "earlier" ? -LYRIC_SYNC_STEP_MS : LYRIC_SYNC_STEP_MS;
  return adjustMs + delta;
}

/** Display like −1.25s, +0.50s, or 0.00s. */
export function formatLyricAdjustMs(adjustMs: number): string {
  const rounded = Math.round(adjustMs);
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  return `${sign}${(Math.abs(rounded) / 1000).toFixed(2)}s`;
}

/** Imported songs store a positive offset when lyrics highlight earlier. */
export function importedOffsetToAdjustMs(lyricOffsetMs: number | undefined): number {
  return -(lyricOffsetMs ?? 0);
}

export function adjustMsToImportedOffset(adjustMs: number): number {
  return -adjustMs;
}

/** Audio time where a lyric clock time is heard, after the user adjustment. */
export function lyricClockToAudioMs(lyricMs: number, adjustMs: number, baseOffsetMs = 0): number {
  return lyricMs + baseOffsetMs + adjustMs;
}

export function shiftKaraokeLine(line: LyricLine, deltaMs: number): LyricLine {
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

export function shiftMyKaraokeLine(line: MyKaraokeLine, deltaMs: number): MyKaraokeLine {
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
