/**
 * Client: translate imported lyrics only after explicit consent.
 * Batches unfinished lines, reuses equivalent choruses, and keeps finished lines on failure.
 */

import { lyricTokensForLine } from "./glossAlign";
import { applyTranslatedLines, linesNeedingTranslate, type TranslatedLineIn } from "./applyTranslate";
import { reuseEquivalentChoruses } from "./chorusReuse";
import { lyricRevisionOf } from "./lyricRevision";
import {
  readTranslateCache,
  writeTranslateCache,
  type CachedTranslatedLine,
} from "./translateCache";
import type { MyKaraokeLine } from "./types";

export type MyKaraokeTranslateResult =
  | {
      ok: true;
      lines: MyKaraokeLine[];
      filled: number;
      completed: number;
      total: number;
      source: "local" | "server" | "mixed" | "cache";
      message?: string;
      fromCache?: boolean;
      unfinished?: number;
    }
  | {
      ok: false;
      error: string;
      detail?: string;
      lines: MyKaraokeLine[];
      filled: number;
      completed: number;
      total: number;
    };

const BATCH = 4;

function cacheToTranslated(lines: CachedTranslatedLine[]): TranslatedLineIn[] {
  return lines.map((l) => ({
    lineId: l.lineId,
    translationEn: l.translationEn,
    phraseGlosses: l.phraseGlosses,
    glosses: l.phraseGlosses,
    wordGlosses: l.wordGlosses,
    wordContexts: l.wordContexts,
    phraseMeanings: l.phraseMeanings,
  }));
}

function completedCount(lines: MyKaraokeLine[]): number {
  return lines.length - linesNeedingTranslate(lines).length;
}

function persistCache(songId: string, lines: MyKaraokeLine[]) {
  writeTranslateCache({
    songId,
    lyricRevision: lyricRevisionOf(lines),
    savedAt: new Date().toISOString(),
    lines: lines.map((l) => ({
      lineId: l.id,
      textVi: l.textVi,
      translationEn: l.textEn,
      phraseGlosses: l.phraseGlosses ?? [],
      wordGlosses: l.wordGlosses,
      wordContexts: l.wordContexts,
      phraseMeanings: l.phraseMeanings,
    })),
  });
}

export function applyCachedTranslations(
  songId: string,
  lines: MyKaraokeLine[],
): MyKaraokeTranslateResult | null {
  const revision = lyricRevisionOf(lines);
  const cached = readTranslateCache(songId, revision);
  if (!cached?.lines.length) return null;
  const usable = cached.lines.filter((hit) => {
    const line = lines.find((l) => l.id === hit.lineId);
    return line && hit.textVi.normalize("NFC") === line.textVi.normalize("NFC");
  });
  if (!usable.length) return null;
  const applied = applyTranslatedLines(lines, cacheToTranslated(usable), {
    overwriteManual: false,
  });
  const reused = reuseEquivalentChoruses(applied.lines);
  const completed = completedCount(reused.lines);
  return {
    ok: true,
    lines: reused.lines,
    filled: applied.filled + reused.reused,
    completed,
    total: lines.length,
    source: "cache",
    fromCache: true,
    unfinished: lines.length - completed,
    message: "Loaded saved translation.",
  };
}

function neighborContext(all: MyKaraokeLine[], index: number, dir: -1 | 1): string {
  const parts: string[] = [];
  for (let step = 1; step <= 2; step++) {
    const row = all[index + dir * step];
    if (row) parts.push(row.textVi);
  }
  return (dir < 0 ? parts.reverse() : parts).join(" / ");
}

function songContextOf(lines: MyKaraokeLine[]): string {
  return lines
    .map((line, i) => `${i + 1}. ${line.textVi}`)
    .join("\n")
    .slice(0, 4000);
}

async function postBatch(
  batch: { line: MyKaraokeLine; index: number }[],
  all: MyKaraokeLine[],
): Promise<
  | { ok: true; translated: TranslatedLineIn[]; unfinished: string[] }
  | { ok: false; error: string; detail?: string; translated: TranslatedLineIn[]; unfinished: string[] }
> {
  const payload = {
    consent: true,
    songContext: songContextOf(all),
    lines: batch.map(({ line, index }) => ({
      lineId: line.id,
      textVi: line.textVi,
      tokens: lyricTokensForLine(line),
      contextBefore: neighborContext(all, index, -1),
      contextAfter: neighborContext(all, index, 1),
    })),
  };

  let res: Response;
  try {
    res = await fetch("/api/sing/my/translate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return {
      ok: false,
      error: "network",
      detail: "Couldn’t reach the translate service.",
      translated: [],
      unfinished: batch.map((b) => b.line.id),
    };
  }

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    message?: string;
    translated?: TranslatedLineIn[];
    unfinished?: string[];
  };

  const translated = Array.isArray(data.translated) ? data.translated : [];
  const unfinished = Array.isArray(data.unfinished)
    ? data.unfinished
    : batch.map((b) => b.line.id);
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      error: data.error || `http_${res.status}`,
      detail:
        res.status === 401 || data.error === "auth_required"
          ? "Sign in is required to translate lyrics. Karaoke still works with the original lyrics."
          : data.message,
      translated,
      unfinished,
    };
  }
  return { ok: true, translated, unfinished };
}

export async function requestMyKaraokeTranslate(args: {
  songId: string;
  lines: MyKaraokeLine[];
  consent: boolean;
  /** When true, clear machine translations and translate every line again. */
  regenerate?: boolean;
  onProgress?: (completed: number, total: number, phase: string) => void;
  onBatch?: (lines: MyKaraokeLine[]) => void;
}): Promise<MyKaraokeTranslateResult> {
  const total = args.lines.length;
  if (!args.consent) {
    return {
      ok: false,
      error: "consent_required",
      detail:
        "Only your lyrics will be sent for translation. Your music stays on your device.",
      lines: args.lines,
      filled: 0,
      completed: completedCount(args.lines),
      total,
    };
  }

  args.onProgress?.(completedCount(args.lines), total, "Preparing your song…");

  let working = args.lines;
  if (!args.regenerate) {
    const cached = applyCachedTranslations(args.songId, working);
    if (cached?.ok) working = cached.lines;
  } else {
    working = working.map((line) =>
      line.translationSource === "manual"
        ? line
        : {
            ...line,
            textEn: "",
            translationSource: "none" as const,
            phraseGlosses: undefined,
            wordGlosses: undefined,
            wordContexts: undefined,
            phraseMeanings: undefined,
          },
    );
  }

  const reused = reuseEquivalentChoruses(working);
  working = reused.lines;
  if (reused.reused) args.onBatch?.(working);

  let needed = linesNeedingTranslate(working);
  if (!needed.length) {
    persistCache(args.songId, working);
    args.onProgress?.(total, total, "Your song is ready!");
    return {
      ok: true,
      lines: working,
      filled: reused.reused,
      completed: total,
      total,
      source: "cache",
      fromCache: true,
      message: "Loaded the saved translation.",
    };
  }

  let filled = reused.reused;
  let lastError: { error: string; detail?: string } | null = null;

  while (true) {
    working = reuseEquivalentChoruses(working).lines;
    needed = linesNeedingTranslate(working);
    if (!needed.length) break;
    const indexes = needed.slice(0, BATCH);
    const slice = indexes.map((index) => ({ line: working[index]!, index }));
    args.onProgress?.(completedCount(working), total, "Translating lyrics…");
    const result = await postBatch(slice, working);
    if (result.translated.length) {
      const applied = applyTranslatedLines(working, result.translated);
      working = reuseEquivalentChoruses(applied.lines).lines;
      filled += applied.filled;
      persistCache(args.songId, working);
      args.onBatch?.(working);
    }
    args.onProgress?.(
      completedCount(working),
      total,
      `${completedCount(working)} of ${total} lines completed`,
    );
    if (!result.ok) {
      lastError = { error: result.error, detail: result.detail };
      break;
    }
    // A successful reply that translated nothing would otherwise loop forever.
    if (!result.translated.length) {
      lastError = {
        error: "translate_incomplete",
        detail: "The translation service returned no usable lines. Retry unfinished lines.",
      };
      break;
    }
  }

  needed = linesNeedingTranslate(working);
  const completed = total - needed.length;
  if (needed.length) {
    return {
      ok: false,
      error: lastError?.error || "translate_incomplete",
      detail:
        lastError?.detail ||
        `${completed} of ${total} lines completed. Retry translates only the unfinished lines.`,
      lines: working,
      filled,
      completed,
      total,
    };
  }

  persistCache(args.songId, working);
  args.onProgress?.(total, total, "Your song is ready!");
  return {
    ok: true,
    lines: working,
    filled,
    completed,
    total,
    source: "server",
    message: "Your song is ready!",
  };
}

/** @deprecated Use requestMyKaraokeTranslate — kept so old imports fail loudly in tests if missed. */
export async function requestMyKaraokeAutoTranslate(
  lines: MyKaraokeLine[],
): Promise<MyKaraokeTranslateResult> {
  return requestMyKaraokeTranslate({ songId: "my-unknown", lines, consent: true });
}
