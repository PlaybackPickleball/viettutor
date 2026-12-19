/**
 * Client: translate imported lyrics on explicit request only.
 * Small contextual batches. Caches by song + lyric revision. No new paid provider.
 */

import { lyricTokensForLine } from "./glossAlign";
import { applyTranslatedLines, type TranslatedLineIn } from "./applyTranslate";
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
      source: "local" | "server" | "mixed" | "cache";
      message?: string;
      fromCache?: boolean;
    }
  | {
      ok: false;
      error: string;
      detail?: string;
      lines: MyKaraokeLine[];
      filled: number;
    };

const BATCH = 4;

function cacheToTranslated(lines: CachedTranslatedLine[]): TranslatedLineIn[] {
  return lines.map((l) => ({
    lineId: l.lineId,
    translationEn: l.translationEn,
    phraseGlosses: l.phraseGlosses,
    glosses: l.phraseGlosses,
  }));
}

export function applyCachedTranslations(
  songId: string,
  lines: MyKaraokeLine[],
): MyKaraokeTranslateResult | null {
  const revision = lyricRevisionOf(lines);
  const cached = readTranslateCache(songId, revision);
  if (!cached?.lines.length) return null;
  const byId = new Map(cached.lines.map((l) => [l.lineId, l]));
  const usable = lines.every((l) => {
    const hit = byId.get(l.id);
    return hit && hit.textVi.normalize("NFC") === l.textVi.normalize("NFC");
  });
  if (!usable) return null;
  const { lines: next, filled } = applyTranslatedLines(lines, cacheToTranslated(cached.lines), {
    overwriteManual: false,
  });
  return {
    ok: true,
    lines: next,
    filled,
    source: "cache",
    fromCache: true,
    message: "Loaded saved translation.",
  };
}

async function postBatch(
  batch: { line: MyKaraokeLine; index: number }[],
  all: MyKaraokeLine[],
): Promise<
  | { ok: true; translated: TranslatedLineIn[]; source: "local" | "server" | "mixed" }
  | { ok: false; error: string; detail?: string; translated: TranslatedLineIn[] }
> {
  const payload = {
    lines: batch.map(({ line, index }) => ({
      lineId: line.id,
      textVi: line.textVi,
      tokens: lyricTokensForLine(line),
      contextBefore: index > 0 ? all[index - 1]!.textVi : "",
      contextAfter: index < all.length - 1 ? all[index + 1]!.textVi : "",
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
    };
  }

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    message?: string;
    source?: "local" | "server" | "mixed";
    translated?: TranslatedLineIn[];
  };

  const translated = Array.isArray(data.translated) ? data.translated : [];
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      error: data.error || `http_${res.status}`,
      detail: data.message,
      translated,
    };
  }
  return { ok: true, translated, source: data.source || "server" };
}

export async function requestMyKaraokeTranslate(args: {
  songId: string;
  lines: MyKaraokeLine[];
  onProgress?: (done: number, total: number) => void;
}): Promise<MyKaraokeTranslateResult> {
  const cached = applyCachedTranslations(args.songId, args.lines);
  if (cached) return cached;

  const total = args.lines.length;
  let working = args.lines;
  let filled = 0;
  let source: "local" | "server" | "mixed" = "local";

  for (let start = 0; start < total; start += BATCH) {
    const slice = args.lines.slice(start, start + BATCH).map((line, offset) => ({
      line,
      index: start + offset,
    }));
    args.onProgress?.(start, total);
    const result = await postBatch(slice, args.lines);
    if (!result.ok) {
      return {
        ok: false,
        error: result.error,
        detail: result.detail,
        lines: args.lines,
        filled: 0,
      };
    }
    if (result.translated.length) {
      const applied = applyTranslatedLines(working, result.translated);
      working = applied.lines;
      filled += applied.filled;
    }
    source = result.source;
  }

  args.onProgress?.(total, total);

  const revision = lyricRevisionOf(working);
  writeTranslateCache({
    songId: args.songId,
    lyricRevision: revision,
    savedAt: new Date().toISOString(),
    lines: working.map((l) => ({
      lineId: l.id,
      textVi: l.textVi,
      translationEn: l.textEn,
      phraseGlosses: l.phraseGlosses ?? [],
    })),
  });

  return {
    ok: true,
    lines: working,
    filled,
    source,
    message: "Machine translated.",
  };
}

/** @deprecated Use requestMyKaraokeTranslate — kept so old imports fail loudly in tests if missed. */
export async function requestMyKaraokeAutoTranslate(
  lines: MyKaraokeLine[],
): Promise<MyKaraokeTranslateResult> {
  return requestMyKaraokeTranslate({ songId: "my-unknown", lines });
}
