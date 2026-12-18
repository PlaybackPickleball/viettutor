import type {
  MyKaraokeLine,
  MyKaraokeTranslationSource,
  MyKaraokeWordTiming,
} from "./types";

function newLineId(i: number): string {
  return `ml-${i}-${Math.random().toString(36).slice(2, 7)}`;
}

function parseClock(min: string, sec: string, fracRaw = "0"): number {
  const frac =
    fracRaw.length <= 2 ? Number(fracRaw) / 100 : Number(fracRaw) / 1000;
  return Number(min) * 60 + Number(sec) + (Number.isFinite(frac) ? frac : 0);
}

/** Split pasted VI (and optional EN) into editable lines. Keep accents; blank lines dropped; choruses stay as separate rows. */
export function parsePlainLyrics(
  rawVi: string,
  rawEn = "",
): Omit<MyKaraokeLine, "id">[] {
  const viLines = rawVi
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const enLines = rawEn
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim());

  return viLines.map((textVi, i) => ({
    textVi,
    textEn: enLines[i] || "",
    translationSource: (enLines[i] ? "manual" : "none") as MyKaraokeTranslationSource,
    start: null,
    end: null,
  }));
}

export function withLineIds(
  rows: Omit<MyKaraokeLine, "id">[],
  idFn: (i: number) => string = newLineId,
): MyKaraokeLine[] {
  return rows.map((row, i) => ({ ...row, id: idFn(i) }));
}

/**
 * Enhanced LRC word tags: `Xin chào <00:01.50>bạn ơi`
 * Builds one timed segment per real stamp boundary (line start or `<mm:ss>`).
 * Does not invent per-syllable clocks inside a segment — multi-word segments share
 * that real start/end; the stage may still split them for tap-to-hear.
 */
export function parseEnhancedLyricBody(
  body: string,
  lineStartSec: number,
): { textVi: string; words: MyKaraokeWordTiming[]; hasWordTags: boolean } {
  if (!/<\d{1,2}:\d{2}/.test(body)) {
    return {
      textVi: body.replace(/\s+/g, " ").trim(),
      words: [],
      hasWordTags: false,
    };
  }

  type Seg = { start: number; text: string };
  const segs: Seg[] = [];
  let cursor = 0;
  let start = lineStartSec;
  const tagRe = /<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(body)) !== null) {
    const chunk = body.slice(cursor, m.index).replace(/\s+/g, " ").trim();
    if (chunk) segs.push({ start, text: chunk });
    start = parseClock(m[1]!, m[2]!, m[3] ?? "0");
    cursor = tagRe.lastIndex;
  }
  const tail = body.slice(cursor).replace(/\s+/g, " ").trim();
  if (tail) segs.push({ start, text: tail });

  const textVi = segs.map((s) => s.text).join(" ");
  // Expand to display words that share the segment's real start (end closed later).
  const words: MyKaraokeWordTiming[] = [];
  let idx = 0;
  for (const seg of segs) {
    for (const w of seg.text.split(/\s+/).filter(Boolean)) {
      words.push({
        id: `mw-${idx}`,
        text: w,
        start: seg.start,
        end: seg.start + 0.05,
      });
      idx += 1;
    }
  }
  return { textVi, words, hasWordTags: words.length > 0 };
}

/**
 * Parse plain / enhanced LRC.
 * Line stamps `[mm:ss.xx]` set real line timing.
 * Word stamps `<mm:ss.xx>` set real word timing when present — never invented otherwise.
 */
export function parseLrc(raw: string): {
  lines: MyKaraokeLine[];
  hasTiming: boolean;
  hasWordTiming: boolean;
  titleHint: string | null;
  offsetMs: number;
} {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  let offsetMs = 0;
  let titleHint: string | null = null;
  const timed: { t: number; text: string }[] = [];
  const untimed: string[] = [];

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    const meta = /^\[(ti|ar|al|by|offset):([^\]]*)\]$/i.exec(line);
    if (meta) {
      const key = meta[1]!.toLowerCase();
      const val = meta[2]!.trim();
      if (key === "ti" && val) titleHint = val;
      if (key === "offset") {
        const n = Number(val);
        if (Number.isFinite(n)) offsetMs = n;
      }
      continue;
    }

    const stampRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    const stamps: number[] = [];
    let m: RegExpExecArray | null;
    let lastIndex = 0;
    while ((m = stampRe.exec(line)) !== null) {
      stamps.push(parseClock(m[1]!, m[2]!, m[3] ?? "0"));
      lastIndex = stampRe.lastIndex;
    }

    if (stamps.length) {
      const lyric = line.slice(lastIndex).trim();
      if (!lyric) continue;
      for (const t of stamps) timed.push({ t, text: lyric });
    } else if (!/^\[.+\]$/.test(line)) {
      untimed.push(line);
    }
  }

  timed.sort((a, b) => a.t - b.t);
  const offsetSec = offsetMs / 1000;
  const lines: MyKaraokeLine[] = [];
  let hasWordTiming = false;

  for (let i = 0; i < timed.length; i++) {
    const cur = timed[i]!;
    const next = timed[i + 1];
    const start = Math.max(0, cur.t + offsetSec);
    const end = next ? Math.max(start + 0.2, next.t + offsetSec) : start + 4;
    const parsed = parseEnhancedLyricBody(cur.text, start);
    let textVi = parsed.textVi || cur.text.replace(/<\d{1,2}:\d{2}(?:\.\d{1,3})?>/g, "").replace(/\s+/g, " ").trim();
    let words: MyKaraokeWordTiming[] | undefined;

    if (parsed.hasWordTags && parsed.words.length) {
      const shifted = parsed.words.map((w, wi) => ({
        ...w,
        id: `mw-${i}-${wi}`,
        start: w.start + offsetSec,
      }));
      words = shifted.map((w, wi) => {
        let wordEnd = end;
        for (let j = wi + 1; j < shifted.length; j++) {
          if (shifted[j]!.start > w.start) {
            wordEnd = shifted[j]!.start;
            break;
          }
        }
        return { ...w, end: Math.max(w.start + 0.05, wordEnd) };
      });
      hasWordTiming = true;
    }

    lines.push({
      id: newLineId(i),
      textVi,
      textEn: "",
      translationSource: "none",
      start,
      end,
      ...(words?.length ? { words } : {}),
    });
  }

  for (let i = 0; i < untimed.length; i++) {
    lines.push({
      id: newLineId(timed.length + i),
      textVi: untimed[i]!,
      textEn: "",
      translationSource: "none",
      start: null,
      end: null,
    });
  }

  return {
    lines,
    hasTiming: timed.length > 0,
    hasWordTiming,
    titleHint,
    offsetMs,
  };
}

/** Detect first chorus-like block: first line whose VI text repeats later. */
export function findFirstChorusIndex(lines: MyKaraokeLine[]): number {
  const seen = new Map<string, number>();
  for (let i = 0; i < lines.length; i++) {
    const key = lines[i]!.textVi.normalize("NFC").toLocaleLowerCase("vi");
    if (seen.has(key)) return seen.get(key)!;
    seen.set(key, i);
  }
  return -1;
}

export function songHasTiming(lines: MyKaraokeLine[]): boolean {
  return lines.some((l) => l.start != null && Number.isFinite(l.start));
}

export function lineHasWordTiming(line: MyKaraokeLine): boolean {
  return Boolean(line.words && line.words.length > 0);
}

/** Active line from real audio position — only among timed lines. */
export function findTimedLineAt(
  lines: MyKaraokeLine[],
  t: number,
): MyKaraokeLine | null {
  const timed = lines.filter((l) => l.start != null && l.end != null);
  if (!timed.length) return null;
  for (let i = timed.length - 1; i >= 0; i--) {
    const l = timed[i]!;
    if (t >= (l.start as number) && t < (l.end as number)) return l;
  }
  const last = timed[timed.length - 1]!;
  if (t >= (last.start as number)) return last;
  return null;
}

export function splitWords(textVi: string): string[] {
  return textVi
    .normalize("NFC")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/** Line fill 0→1 from real line clocks (seconds). */
export function lineFillProgress(tSec: number, start: number, end: number): number {
  const span = Math.max(0.05, end - start);
  return Math.max(0, Math.min(1, (tSec - start) / span));
}

export type DisplayWordTiming = MyKaraokeWordTiming & {
  /** `lrc` = real enhanced-LRC stamps; `display` = even split inside real line clocks (catalog look, not STT). */
  source: "lrc" | "display";
};

/**
 * Words for progressive coral fill — matches catalog Sing look.
 * Prefers real enhanced-LRC word stamps; otherwise splits the line evenly across
 * real line start→end for display only (same idea as local lyric redistributeTokens).
 */
export function displayWordsForLine(line: MyKaraokeLine): DisplayWordTiming[] {
  if (line.words?.length) {
    return line.words.map((w) => ({ ...w, source: "lrc" as const }));
  }
  if (line.start == null || line.end == null) return [];
  const parts = splitWords(line.textVi);
  if (!parts.length) return [];
  const start = line.start;
  const span = Math.max(0.05, line.end - start);
  const step = span / parts.length;
  return parts.map((text, i) => ({
    id: `${line.id}-dw-${i}`,
    text,
    start: start + i * step,
    end: start + (i + 1) * step,
    source: "display" as const,
  }));
}
