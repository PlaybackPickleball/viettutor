/**
 * Client: fill line EN + per-word glosses after upload (catalog Learn look).
 * Uses existing OpenAI binding via /api/sing/my/translate — no new paid provider.
 */

import type { MyKaraokeLine } from "./types";
import { applyTranslatedLines, linesNeedingTranslate, type TranslatedLineIn } from "./applyTranslate";

export type MyKaraokeTranslateResult =
  | {
      ok: true;
      lines: MyKaraokeLine[];
      filled: number;
      source: "local" | "server" | "mixed";
      message?: string;
    }
  | { ok: false; error: string; detail?: string; lines: MyKaraokeLine[] };

export async function requestMyKaraokeAutoTranslate(
  lines: MyKaraokeLine[],
): Promise<MyKaraokeTranslateResult> {
  const needIdx = linesNeedingTranslate(lines);
  if (!needIdx.length) {
    return { ok: true, lines, filled: 0, source: "local", message: "English already filled." };
  }

  const payload = {
    lines: needIdx.map((i) => ({
      i,
      textVi: lines[i]!.textVi,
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
      lines,
    };
  }

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    message?: string;
    source?: "local" | "server" | "mixed";
    translated?: TranslatedLineIn[];
  };

  if (!res.ok || !data.ok || !Array.isArray(data.translated)) {
    return {
      ok: false,
      error: data.error || `http_${res.status}`,
      detail: data.message,
      lines,
    };
  }

  const { lines: next, filled } = applyTranslatedLines(lines, data.translated);
  return {
    ok: true,
    lines: next,
    filled,
    source: data.source || "server",
    message: data.message,
  };
}
