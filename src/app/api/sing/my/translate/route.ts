import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { getIdentity } from "../../../../../../cursor/identity";
import {
  lyricTokensFromText,
  mergeGlossGaps,
  validatePhraseGlosses,
} from "@/lib/myKaraoke/glossAlign";
import {
  dictionaryLineTranslation,
  dictionaryPhraseGlosses,
} from "@/lib/myKaraoke/dictionaryGlosses";
import type { MyKaraokePhraseGloss } from "@/lib/myKaraoke/types";
import { chatJson, isAiConfigured } from "@/lib/services/aiProvider";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LINES = 8;
const MAX_LINE_CHARS = 200;
const MAX_CONTEXT_CHARS = 200;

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

type OutLine = {
  lineId: string;
  translationEn: string;
  glosses: MyKaraokePhraseGloss[];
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

function localFill(line: InLine): OutLine {
  return {
    lineId: line.lineId,
    translationEn: dictionaryLineTranslation(line.textVi),
    glosses: validatePhraseGlosses(line.tokens.length, dictionaryPhraseGlosses(line.textVi, line.tokens)),
  };
}

function parseAiGlosses(tokenCount: number, raw: unknown): MyKaraokePhraseGloss[] {
  return validatePhraseGlosses(tokenCount, raw);
}

/**
 * POST { lines: [{ lineId, textVi, tokens, contextBefore?, contextAfter? }] }
 * → natural line EN + glosses with start/end token indexes.
 * Reuses existing OPENAI_API_KEY. Does not log lyric text. No new paid provider.
 */
export async function POST(req: Request) {
  const key = await rateKey(req);
  const limited = await takeRateLimitToken(`mk-tr:${key}`, { limit: 24, windowMs: 60_000 });
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", message: "Too many lyric translates — wait a moment." },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  let body: { lines?: unknown };
  try {
    body = (await req.json()) as { lines?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const raw = Array.isArray(body.lines) ? body.lines.slice(0, MAX_LINES) : [];
  const lines: InLine[] = [];
  for (const row of raw) {
    const parsed = parseLine(row);
    if (parsed) lines.push(parsed);
  }
  if (!lines.length) {
    return NextResponse.json({ ok: false, error: "lyrics_required" }, { status: 400 });
  }

  const translated: OutLine[] = lines.map(localFill);
  const identity = await getIdentity(req);
  const signedIn = identity.verified;
  const missingLocalLine = translated.some((t) => !t.translationEn.trim());

  if (!isAiConfigured()) {
    if (missingLocalLine) {
      const anyLocal = translated.some((t) => t.translationEn || t.glosses.length);
      return NextResponse.json(
        {
          ok: false,
          error: "translate_unavailable",
          message:
            "Automatic lyric translation isn’t configured on this server. Karaoke still works with the original lyrics.",
          translated,
          source: anyLocal ? "local" : "none",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({
      ok: true,
      source: "local",
      translated,
      message: "Machine translated.",
    });
  }

  if (isAiConfigured()) {
    const aiLimited = await takeRateLimitToken(`mk-tr-ai:${key}`, { limit: 12, windowMs: 60_000 });
    if (!aiLimited.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "rate_limited",
          message: "Too many automatic translates — wait a moment, then retry.",
          translated,
          source: "local",
        },
        { status: 429, headers: { "retry-after": String(aiLimited.retryAfterSec) } },
      );
    }

    const userPayload = lines.map((l) => ({
      lineId: l.lineId,
      textVi: l.textVi,
      tokens: l.tokens,
      contextBefore: l.contextBefore || "",
      contextAfter: l.contextAfter || "",
    }));

    const result = await chatJson({
      system: `You translate Vietnamese song lyrics for ÁMi Lingua karaoke (Southern learners).
Reply JSON only:
{"lines":[{"lineId":string,"translationEn":string,"glosses":[{"start":number,"end":number,"textEn":string}]}]}
Rules:
- lineId must match the request exactly.
- translationEn = one natural English sentence for the whole line. Use contextBefore/contextAfter. Do NOT build it by joining glosses.
- tokens are the original Vietnamese tokens (space-separated syllables). Gloss start/end are inclusive indexes into that tokens array.
- Group multi-syllable Vietnamese words: one gloss for “bây giờ” (indexes covering both tokens), not a separate meaning per syllable.
- Keep accents and punctuation; do not rewrite tokens.
- Unknown or uncertain spans: omit the gloss rather than guessing indexes.
- Glosses are short meanings in this line (a few words), not the full sentence.
- Do not invent speaker identity. Never store or echo secrets. Concise.`,
      user: JSON.stringify({ lines: userPayload }),
      maxTokens: 2200,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "translate_failed",
          message: "The translation service could not finish. Karaoke still works — tap Retry.",
          translated,
          source: "local",
        },
        { status: 502 },
      );
    }

    const data = result.data as {
      lines?: {
        lineId?: unknown;
        translationEn?: unknown;
        glosses?: unknown;
      }[];
    };
    const byId = new Map<string, { translationEn: string; glosses: MyKaraokePhraseGloss[] }>();
    for (const row of data.lines || []) {
      if (typeof row.lineId !== "string") continue;
      const line = lines.find((l) => l.lineId === row.lineId);
      if (!line) continue;
      const translationEn = typeof row.translationEn === "string" ? row.translationEn.trim() : "";
      const glosses = parseAiGlosses(line.tokens.length, row.glosses);
      byId.set(row.lineId, { translationEn, glosses });
    }

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx]!;
      const ai = byId.get(line.lineId);
      const local = translated[idx]!;
      const aiGlosses = ai?.glosses ?? [];
      translated[idx] = {
        lineId: line.lineId,
        translationEn: ai?.translationEn || local.translationEn,
        glosses: mergeGlossGaps(line.tokens.length, aiGlosses, local.glosses),
      };
    }
  }

  const missingLine = translated.some((t) => !t.translationEn.trim());
  if (missingLine) {
    return NextResponse.json(
      {
        ok: false,
        error: signedIn ? "translate_incomplete" : "translate_unavailable",
        message: signedIn
          ? "Some lines still have no natural English. Karaoke still works — tap Retry."
          : "Automatic translation did not finish for every line. Karaoke still works with the original lyrics.",
        translated,
        source: "mixed",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    source: "server",
    translated,
    message: "Machine translated.",
  });
}
