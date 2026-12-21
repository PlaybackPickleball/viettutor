import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { getIdentity } from "../../../../../../cursor/identity";
import { lyricTokensFromText } from "@/lib/myKaraoke/glossAlign";
import { validateAiLine } from "@/lib/myKaraoke/translateValidate";
import { chatJson, isAiConfigured } from "@/lib/services/aiProvider";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LINES = 6;
const MAX_LINE_CHARS = 200;
const MAX_CONTEXT_CHARS = 400;
const MAX_BODY_CHARS = 24_000;
const MAX_SONG_CONTEXT_CHARS = 4_000;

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

const TRANSLATE_SCHEMA = {
  name: "lyric_translation",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["lines"],
    properties: {
      lines: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["lineId", "translationEn", "words", "phrases"],
          properties: {
            lineId: { type: "string" },
            translationEn: { type: "string" },
            words: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["id", "meaning"],
                properties: {
                  id: { type: "integer" },
                  meaning: { type: "string" },
                  context: { type: "string" },
                },
              },
            },
            phrases: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["wordIds", "meaning"],
                properties: {
                  wordIds: { type: "array", items: { type: "integer" } },
                  meaning: { type: "string" },
                },
              },
            },
          },
        },
      },
    },
  },
};

/**
 * POST { consent: true, lines: [{ lineId, textVi, tokens, contextBefore?, contextAfter? }], songContext? }
 * Lyrics only. Audio is rejected. No dictionary fallback and no lyric logging.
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

  if (!isAiConfigured()) {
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

  const aiLimited = await takeRateLimitToken(`mk-tr-ai:${key}`, { limit: 10, windowMs: 60_000 });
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

  const hourly = await takeRateLimitToken(`mk-tr-hour:${key}`, { limit: 40, windowMs: 60 * 60_000 });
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

  const songContext =
    typeof body.songContext === "string"
      ? body.songContext.normalize("NFC").trim().slice(0, MAX_SONG_CONTEXT_CHARS)
      : "";

  const userPayload = {
    songContext,
    lines: lines.map((l) => ({
      lineId: l.lineId,
      tokens: l.tokens.map((text, id) => ({ id, text })),
      contextBefore: l.contextBefore || "",
      contextAfter: l.contextAfter || "",
    })),
  };

  const result = await chatJson({
    system: `You translate Vietnamese song lyrics for ẤMi Viet learners.
Reply with JSON only. Do not include original lyric text, timestamps, or rewritten tokens.
{"lines":[{"lineId":string,"translationEn":string,"words":[{"id":number,"meaning":string,"context":string}],"phrases":[{"wordIds":number[],"meaning":string}]}]}
Rules:
- lineId must match the request exactly.
- words must include every token id from the request, in any order. meaning is a short English gloss for that token in this song.
- phrases group consecutive token ids for compounds, idioms, or multi-syllable words such as "bây giờ". Omit a phrase rather than guessing ids.
- translationEn is one natural English sentence for the whole line. Preserve meaning and emotion. Do not force Vietnamese word order.
- Use songContext, contextBefore, and contextAfter. Vietnamese pronouns depend on who is singing and who is addressed: anh may mean I or you. Do not use a fixed pronoun dictionary.
- Keep glosses short. Do not invent a speaker the lyrics do not support.
- Never return the original Vietnamese as if you were allowed to change it.`,
    user: JSON.stringify(userPayload),
    maxTokens: 2800,
    jsonSchema: TRANSLATE_SCHEMA,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "translate_failed",
        message: "The translation service could not finish. Finished lines stay saved — tap Retry.",
      },
      { status: 502 },
    );
  }

  const data = result.data as { lines?: unknown };
  const rows = Array.isArray(data.lines) ? data.lines : [];
  const translated = [];
  const unfinished: string[] = [];
  for (const line of lines) {
    const row = rows.find(
      (item) => item && typeof item === "object" && (item as { lineId?: unknown }).lineId === line.lineId,
    );
    const valid = row ? validateAiLine(line, row) : null;
    if (!valid) {
      unfinished.push(line.lineId);
      continue;
    }
    translated.push({
      lineId: valid.lineId,
      translationEn: valid.translationEn,
      glosses: valid.glosses,
      phraseGlosses: valid.glosses,
      wordGlosses: valid.wordGlosses,
      wordContexts: valid.wordContexts,
      phraseMeanings: valid.phrases.map((phrase) => ({
        start: phrase.wordIds[0]!,
        end: phrase.wordIds[phrase.wordIds.length - 1]!,
        text: phrase.text,
        meaning: phrase.meaning,
      })),
    });
  }

  if (!translated.length) {
    return NextResponse.json(
      {
        ok: false,
        error: "translate_incomplete",
        message: "No line passed validation. Original lyrics are unchanged — tap Retry.",
        unfinished,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    source: "server",
    translated,
    unfinished,
    message: unfinished.length
      ? "Some lines still need translation."
      : "Machine translated.",
  });
}
