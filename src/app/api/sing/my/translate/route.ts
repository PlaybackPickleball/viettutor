import { NextResponse } from "next/server";
import { lyricTokensFromText } from "@/lib/myKaraoke/glossAlign";
import {
  importedTranslateConfigured,
  translateImportedLines,
} from "@/lib/myKaraoke/importedLineTranslate";
import {
  importedTranslateBillableChars,
  releaseKaraokeTranslateChars,
  reserveKaraokeTranslateChars,
} from "@/lib/myKaraoke/translateBudget";
import { resolveMyKaraokeViewer, withMyKaraokeCookie } from "@/lib/myKaraoke/viewer";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LINES = 6;
const MAX_LINE_CHARS = 200;
const MAX_CONTEXT_CHARS = 400;
const MAX_BODY_CHARS = 24_000;

type InLine = {
  lineId: string;
  textVi: string;
  tokens: string[];
  contextBefore?: string;
  contextAfter?: string;
};

function parseLine(row: unknown): InLine | null {
  if (!row || typeof row !== "object") return null;
  const rec = row as {
    lineId?: unknown;
    id?: unknown;
    textVi?: unknown;
    tokens?: unknown;
    contextBefore?: unknown;
    contextAfter?: unknown;
  };
  const lineId = String(rec.lineId || rec.id || "")
    .trim()
    .slice(0, 80);
  const textVi = String(rec.textVi || "")
    .normalize("NFC")
    .trim()
    .slice(0, MAX_LINE_CHARS);
  if (!lineId || !textVi) return null;
  const tokens = Array.isArray(rec.tokens)
    ? rec.tokens.map((t) => String(t || "").normalize("NFC")).filter(Boolean)
    : lyricTokensFromText(textVi);
  const joined = tokens.join(" ").replace(/\s+/g, " ").trim();
  const expected = textVi.replace(/\s+/g, " ").trim();
  if (!tokens.length || joined !== expected) {
    return null;
  }
  const contextBefore =
    typeof rec.contextBefore === "string"
      ? rec.contextBefore.normalize("NFC").trim().slice(0, MAX_CONTEXT_CHARS)
      : "";
  const contextAfter =
    typeof rec.contextAfter === "string"
      ? rec.contextAfter.normalize("NFC").trim().slice(0, MAX_CONTEXT_CHARS)
      : "";
  return { lineId, textVi, tokens, contextBefore, contextAfter };
}

function hasAudioField(body: Record<string, unknown>): boolean {
  return ["audio", "audioBase64", "audioUrl", "blob", "file"].some((key) => key in body);
}

function translateFailureStatus(code: string): number {
  if (code === "missing_key" || code === "invalid_key") return 503;
  if (code === "quota") return 429;
  if (code === "timeout") return 504;
  return 502;
}

/**
 * POST { consent: true, lines: [{ lineId, textVi, tokens, contextBefore?, contextAfter? }], songContext? }
 * Lyrics only. Audio is rejected. Line English uses Google Translate. No lyric logging.
 */
export async function POST(req: Request) {
  const viewer = await resolveMyKaraokeViewer(req);
  const reply = (body: unknown, init?: { status?: number; headers?: HeadersInit }) =>
    withMyKaraokeCookie(NextResponse.json(body, init), viewer);

  const limited = await takeRateLimitToken(`mk-tr:${viewer.viewerKey}`, { limit: 20, windowMs: 60_000 });
  if (!limited.ok) {
    return reply(
      { ok: false, error: "rate_limited", message: "Too many lyric translates — wait a moment." },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }
  const globalMinute = await takeRateLimitToken("mk-tr:global-minute", { limit: 60, windowMs: 60_000 });
  if (!globalMinute.ok) {
    return reply(
      { ok: false, error: "rate_limited", message: "Too many lyric translates — wait a moment." },
      { status: 429, headers: { "retry-after": String(globalMinute.retryAfterSec) } },
    );
  }

  const declared = Number(req.headers.get("content-length") || "0");
  if (declared > MAX_BODY_CHARS) {
    return reply(
      { ok: false, error: "request_too_large", message: "That lyric batch is too large." },
      { status: 413 },
    );
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return reply({ ok: false, error: "bad_json" }, { status: 400 });
  }
  if (rawText.length > MAX_BODY_CHARS) {
    return reply(
      { ok: false, error: "request_too_large", message: "That lyric batch is too large." },
      { status: 413 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return reply({ ok: false, error: "bad_json" }, { status: 400 });
  }

  if (hasAudioField(body)) {
    return reply(
      {
        ok: false,
        error: "audio_rejected",
        message: "Only lyrics can be sent for translation. Music stays on your device.",
      },
      { status: 400 },
    );
  }

  if (body.consent !== true) {
    return reply(
      {
        ok: false,
        error: "consent_required",
        message:
          "Only your lyrics will be sent for translation. Your music stays on your device. Confirm before translating.",
      },
      { status: 403 },
    );
  }

  const rawLines = Array.isArray(body.lines) ? body.lines : [];
  if (rawLines.length > MAX_LINES) {
    return reply(
      { ok: false, error: "request_too_large", message: "Send fewer lyric lines in each batch." },
      { status: 413 },
    );
  }

  const lines: InLine[] = [];
  for (const row of rawLines) {
    const parsed = parseLine(row);
    if (parsed) lines.push(parsed);
  }
  if (!lines.length) {
    return reply({ ok: false, error: "lyrics_required" }, { status: 400 });
  }

  if (!importedTranslateConfigured()) {
    return reply(
      {
        ok: false,
        error: "translate_unavailable",
        message:
          "Automatic lyric translation isn’t configured on this server. Karaoke still works with the original lyrics.",
        source: "none",
      },
      { status: 503 },
    );
  }

  // A 45-line song is about 12 batches of 4. Keep a cap, but leave room to finish one song.
  const aiLimited = await takeRateLimitToken(`mk-tr-ai:${viewer.viewerKey}`, { limit: 30, windowMs: 60_000 });
  if (!aiLimited.ok) {
    return reply(
      {
        ok: false,
        error: "rate_limited",
        message: "Too many automatic translates — wait a moment, then retry.",
      },
      { status: 429, headers: { "retry-after": String(aiLimited.retryAfterSec) } },
    );
  }

  const hourly = await takeRateLimitToken(`mk-tr-hour:${viewer.viewerKey}`, {
    limit: 120,
    windowMs: 60 * 60_000,
  });
  if (!hourly.ok) {
    return reply(
      {
        ok: false,
        error: "rate_limited",
        message: "Translation limit reached for now. Finished lines stay saved — retry later.",
      },
      { status: 429, headers: { "retry-after": String(hourly.retryAfterSec) } },
    );
  }

  const reserved = await reserveKaraokeTranslateChars({
    viewerKey: viewer.viewerKey,
    chars: importedTranslateBillableChars(lines),
    unbound: viewer.unbound,
  });
  if (!reserved.ok) {
    return reply(
      {
        ok: false,
        error: "usage_limit",
        message: "Translation limit reached for now. Finished lines stay saved — retry later.",
      },
      { status: 429 },
    );
  }

  const result = await translateImportedLines(lines);
  if (!result.ok) {
    await releaseKaraokeTranslateChars(reserved.reservation).catch(() => undefined);
    const status = translateFailureStatus(result.code);
    return reply(
      {
        ok: false,
        error: result.code === "missing_key" || result.code === "invalid_key" ? "translate_unavailable" : "translate_failed",
        message:
          result.code === "missing_key" || result.code === "invalid_key"
            ? "Automatic lyric translation isn’t configured on this server. Karaoke still works with the original lyrics."
            : "The translation service could not finish. Finished lines stay saved — tap Retry.",
      },
      { status },
    );
  }

  return reply({
    ok: true,
    source: "server",
    provider: "google",
    translated: result.translated,
    unfinished: result.unfinished,
    message: result.unfinished.length
      ? "Some lines still need translation."
      : "Machine translated.",
  });
}
