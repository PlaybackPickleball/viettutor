import type { MyKaraokeLine, MyKaraokeTranslationSource } from "./types";

function newLineId(i: number): string {
  return `ml-${i}-${Math.random().toString(36).slice(2, 7)}`;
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
 * Parse Enhanced / plain LRC.
 * Supports [mm:ss.xx]lyric and [mm:ss]lyric. Ignores [ti]/[ar]/[al]/[offset:] tags for timing
 * except offset which shifts all times. Untimed leftover text becomes unsynced lines.
 */
export function parseLrc(raw: string): {
  lines: MyKaraokeLine[];
  hasTiming: boolean;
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

    // One or more timestamps then lyric text: [00:12.00][00:45.00]chorus
    const stampRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    const stamps: number[] = [];
    let m: RegExpExecArray | null;
    let lastIndex = 0;
    while ((m = stampRe.exec(line)) !== null) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const fracRaw = m[3] ?? "0";
      const frac =
        fracRaw.length <= 2
          ? Number(fracRaw) / 100
          : Number(fracRaw) / 1000;
      stamps.push(min * 60 + sec + (Number.isFinite(frac) ? frac : 0));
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

  for (let i = 0; i < timed.length; i++) {
    const cur = timed[i]!;
    const next = timed[i + 1];
    const start = Math.max(0, cur.t + offsetSec);
    const end = next ? Math.max(start + 0.2, next.t + offsetSec) : start + 4;
    lines.push({
      id: newLineId(i),
      textVi: cur.text,
      textEn: "",
      translationSource: "none",
      start,
      end,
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
  // After last start but before end of last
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
