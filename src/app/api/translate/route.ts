import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { getIdentity, type VerifiedIdentity } from "../../../../cursor/identity";
import {
  lookupLocal,
  normalizeQtText,
  QT_MAX_CHARS,
  type QuickTranslateHit,
  type TranslateContext,
  type TranslateDirection,
} from "@/lib/quickTranslate";
import { chatJson, isAiConfigured } from "@/lib/services/aiProvider";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";

/**
 * Quick Translate — local lexicon for everyone; OpenAI assist only for signed-in viewers.
 * Does not persist personal text. Reuses existing OPENAI_API_KEY only — no new paid provider.
 * Anonymous callers never trigger paid OpenAI (same UX as local-only when key unset).
 */

const CONTEXTS = new Set<TranslateContext>(["neutral", "family", "friend", "polite"]);

function clientIp(request: Request): string {
  // Prefer platform-injected real IP when present; do not trust client-spoofable lists alone.
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const xf = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xf) return xf;
  return "unknown";
}

function viewerKey(request: Request, identity: VerifiedIdentity | null): string {
  if (identity) {
    if (identity.kind === "person" && identity.userId) return `u:${identity.userId}`;
    return `k:${identity.idp.sub}`;
  }
  const hash = createHash("sha256").update(`qt:${clientIp(request)}`).digest("hex").slice(0, 24);
  return `anon:${hash}`;
}

async function optionalIdentity(request: Request): Promise<VerifiedIdentity | null> {
  const identity = await getIdentity(request);
  return identity.verified ? identity : null;
}

function parseDirection(v: unknown): TranslateDirection | null {
  if (v === "en_to_vi" || v === "vi_to_en") return v;
  return null;
}

function parseContext(v: unknown): TranslateContext {
  if (typeof v === "string" && CONTEXTS.has(v as TranslateContext)) {
    return v as TranslateContext;
  }
  return "neutral";
}

export async function POST(request: Request) {
  const identity = await optionalIdentity(request);
  const key = viewerKey(request, identity);

  // Tighter bucket for anonymous local lookups; signed-in share the assist path below.
  const limit = identity ? 30 : 20;
  const limited = await takeRateLimitToken(`qt:${key}`, { limit, windowMs: 60_000 });
  if (!limited.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        message: "Too many translates — wait a moment, then try again.",
      },
      {
        status: 429,
        headers: {
          "cache-control": "private, no-store",
          "retry-after": String(limited.retryAfterSec),
        },
      },
    );
  }

  let text = "";
  let direction: TranslateDirection = "en_to_vi";
  let context: TranslateContext = "neutral";
  try {
    const body = (await request.json()) as {
      text?: string;
      direction?: string;
      context?: string;
    };
    text = typeof body.text === "string" ? normalizeQtText(body.text) : "";
    direction = parseDirection(body.direction) ?? "en_to_vi";
    context = parseContext(body.context);
  } catch {
    return NextResponse.json(
      { ok: false, code: "empty", message: "Couldn’t read that request." },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  if (!text) {
    return NextResponse.json(
      { ok: false, code: "empty", message: "Type or paste a word or short sentence." },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  if (text.length > QT_MAX_CHARS) {
    return NextResponse.json(
      {
        ok: false,
        code: "too_long",
        message: `Keep it under ${QT_MAX_CHARS} characters.`,
      },
      { status: 413, headers: { "cache-control": "private, no-store" } },
    );
  }

  const local = lookupLocal({ text, direction, context });
  if (local.ok) {
    return NextResponse.json(local, { headers: { "cache-control": "private, no-store" } });
  }

  // Paid OpenAI assist — signed-in viewers only (matches TTS / English translate).
  if (!identity) {
    return NextResponse.json(
      {
        ok: false,
        code: "local_only",
        localOnly: true,
        message:
          "Not in the local lesson dictionary. Automatic translation needs a signed-in session — we won’t invent a translation.",
      },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  if (!isAiConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: "local_only",
        localOnly: true,
        message:
          "Not in the local lesson dictionary, and automatic translation isn’t configured. We won’t invent a translation.",
      },
      { status: 503, headers: { "cache-control": "private, no-store" } },
    );
  }

  const aiLimited = await takeRateLimitToken(`qt-ai:${key}`, { limit: 12, windowMs: 60_000 });
  if (!aiLimited.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        message: "Too many automatic translates — wait a moment, then try again.",
      },
      {
        status: 429,
        headers: {
          "cache-control": "private, no-store",
          "retry-after": String(aiLimited.retryAfterSec),
        },
      },
    );
  }

  const contextHint =
    context === "family"
      ? "Learner chose optional register: speaking to family (Southern family pronouns like con/Má when natural). Do not invent who the other person is."
      : context === "friend"
        ? "Learner chose optional register: speaking to a friend (casual). Do not invent names or relationships."
        : context === "polite"
          ? "Learner chose optional register: polite / soft. Do not invent who the listener is."
          : "No register chosen — translate neutrally; do not guess who someone is.";

  const isWord = !/\s/.test(text) && text.length <= 40;

  const result = await chatJson({
    system: `You are ÁMi Lingua Quick Translate. Translate between English and Vietnamese for Southern Vietnamese learners.
Reply JSON only:
{"kind":"word"|"sentence","translation":string,"meaning":string|null,"exampleVi":string|null,"exampleEn":string|null,"speakVi":string,"note":string|null}
Rules:
- direction=${direction}. For en_to_vi, translation is Vietnamese; for vi_to_en, translation is English.
- Sentences: one natural translation first (not word-by-word).
- Words: most common meaning in "meaning"; one short example in exampleVi/exampleEn.
- speakVi must be the Vietnamese text to pronounce (the VI side).
- ${contextHint}
- If unsure, say so briefly in note and still give best-effort translation, or leave translation empty only if impossible.
- Never invent personal details about the learner. Do not store or echo secrets.
- Keep translations concise.`,
    user: text.slice(0, QT_MAX_CHARS),
    maxTokens: 350,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: "ai_error",
        message: "Translation service is unavailable right now. Try a lesson word, or try again later.",
      },
      { status: 502, headers: { "cache-control": "private, no-store" } },
    );
  }

  const data = result.data as {
    kind?: string;
    translation?: unknown;
    meaning?: unknown;
    exampleVi?: unknown;
    exampleEn?: unknown;
    speakVi?: unknown;
    note?: unknown;
  };

  const translation =
    typeof data.translation === "string" ? data.translation.trim() : "";
  if (!translation) {
    return NextResponse.json(
      {
        ok: false,
        code: "not_found",
        message: "Couldn’t translate that safely. Try a shorter phrase from your lessons.",
      },
      { status: 502, headers: { "cache-control": "private, no-store" } },
    );
  }

  const speakVi =
    typeof data.speakVi === "string" && data.speakVi.trim()
      ? data.speakVi.trim()
      : direction === "en_to_vi"
        ? translation
        : text;

  const exampleVi = typeof data.exampleVi === "string" ? data.exampleVi.trim() : "";
  const exampleEn = typeof data.exampleEn === "string" ? data.exampleEn.trim() : "";

  const hit: QuickTranslateHit = {
    ok: true,
    source: "server",
    direction,
    kind: data.kind === "word" || isWord ? "word" : "sentence",
    query: text,
    translation,
    meaning: typeof data.meaning === "string" && data.meaning.trim() ? data.meaning.trim() : undefined,
    example:
      exampleVi && exampleEn
        ? { vi: exampleVi, en: exampleEn }
        : undefined,
    contextApplied: context,
    contextNote: typeof data.note === "string" && data.note.trim() ? data.note.trim() : undefined,
    audio: {
      speakText: speakVi,
      nativePath: null,
      status: "tts_fallback",
      label: "Synthetic / fallback voice · accent not verified as Southern teaching take",
      traceNote: "Server translation · no approved native clip for this line",
    },
    providerNote:
      "Server assist via existing OpenAI binding (signed-in). Personal text is not saved by default.",
  };

  return NextResponse.json(hit, { headers: { "cache-control": "private, no-store" } });
}
