import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { getIdentity } from "../../../../../../cursor/identity";
import { lyricTokensFromText } from "@/lib/myKaraoke/glossAlign";
import {
  importedTranslateConfigured,
  translateImportedLines,
} from "@/lib/myKaraoke/importedLineTranslate";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LINES = 6;
const MAX_LINE_CHARS = 200;
const MAX_CONTEXT_CHARS = 400;
const MAX_BODY_CHARS = 24_000;

function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const xf = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xf) return xf;
  return "unknown";
}

async function rateKey(request: Request): Promise<string> {
  const identity = await getIdentity(request);
  if (identity.verified) {
    if (identity.kind === "person" && identity.userId) return `u:${identity.userId}`;
    return `k:${identity.idp.sub}`;
  }
  const hash = createHash("sha256").update(`mk-tr:${clientIp(request)}`).digest("hex").slice(0, 24);
  return `anon:${hash}`;
}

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
  const key = await rateKey(req);
  const limited = await takeRateLimitToken(`mk-tr:${key}`, { limit: 20, windowMs: 60_000 });
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", message: "Too many lyric translates — wait a moment." },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const declared = Number(req.headers.get("content-length") || "0");
  if (declared > MAX_BODY_CHARS) {
    return NextResponse.json(
      { ok: false, error: "request_too_large", message: "That lyric batch is too large." },
      { status: 413 },
    );
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }
  if (rawText.length > MAX_BODY_CHARS) {
    return NextResponse.json(
      { ok: false, error: "request_too_large", message: "That lyric batch is too large." },
      { status: 413 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  if (hasAudioField(body)) {
    return NextResponse.json(
      {
        ok: false,
        error: "audio_rejected",
        message: "Only lyrics can be sent for translation. Music stays on your device.",
      },
      { status: 400 },
    );
  }

  if (body.consent !== true) {
    return NextResponse.json(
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
    return NextResponse.json(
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
    return NextResponse.json({ ok: false, error: "lyrics_required" }, { status: 400 });
  }

  if (!importedTranslateConfigured()) {
    return NextResponse.json(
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
  const aiLimited = await takeRateLimitToken(`mk-tr-ai:${key}`, { limit: 30, windowMs: 60_000 });
  if (!aiLimited.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "rate_limited",
        message: "Too many automatic translates — wait a moment, then retry.",
      },
      { status: 429, headers: { "retry-after": String(aiLimited.retryAfterSec) } },
    );
  }

  const hourly = await takeRateLimitToken(`mk-tr-hour:${key}`, { limit: 120, windowMs: 60 * 60_000 });
  if (!hourly.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "rate_limited",
        message: "Translation limit reached for now. Finished lines stay saved — retry later.",
      },
      { status: 429, headers: { "retry-after": String(hourly.retryAfterSec) } },
    );
  }

  const result = await translateImportedLines(lines);
  if (!result.ok) {
    const status = translateFailureStatus(result.code);
    return NextResponse.json(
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

  return NextResponse.json({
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
