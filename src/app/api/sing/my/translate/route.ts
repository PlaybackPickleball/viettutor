import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { getIdentity } from "../../../../../../cursor/identity";
import { splitWords } from "@/lib/myKaraoke/lyrics";
import { lookupLocal } from "@/lib/quickTranslate";
import { chatJson, isAiConfigured } from "@/lib/services/aiProvider";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";
import { lookupWordMeaning } from "@/lib/myKaraoke/voice";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LINES = 40;
const MAX_LINE_CHARS = 200;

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

type InLine = { i: number; textVi: string };

function localGlosses(textVi: string): string[] {
  return splitWords(textVi).map((w) => lookupWordMeaning(w).meaningEn || "");
}

function localLineEn(textVi: string): string {
  const hit = lookupLocal({ text: textVi, direction: "vi_to_en", context: "neutral" });
  return hit.ok && hit.translation ? hit.translation : "";
}

/**
 * POST { lines: [{ i, textVi }] } → line EN + per-word glosses (catalog Learn look).
 * Reuses existing OPENAI_API_KEY — no new paid provider. Rate-limited; text not persisted.
 */
export async function POST(req: Request) {
  const key = await rateKey(req);
  const limited = await takeRateLimitToken(`mk-tr:${key}`, { limit: 8, windowMs: 60_000 });
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, error: "rate_limited", message: "Too many lyric translates — wait a moment." },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  let body: { lines?: InLine[] };
  try {
    body = (await req.json()) as { lines?: InLine[] };
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const raw = Array.isArray(body.lines) ? body.lines.slice(0, MAX_LINES) : [];
  const lines: InLine[] = [];
  for (const row of raw) {
    if (typeof row?.i !== "number" || !Number.isFinite(row.i)) continue;
    const textVi = String(row.textVi || "")
      .normalize("NFC")
      .trim()
      .slice(0, MAX_LINE_CHARS);
    if (!textVi) continue;
    lines.push({ i: Math.max(0, Math.floor(row.i)), textVi });
  }
  if (!lines.length) {
    return NextResponse.json({ ok: false, error: "lyrics_required" }, { status: 400 });
  }

  // Local-first fill
  const translated: {
    i: number;
    translationEn: string;
    glosses: string[];
  }[] = lines.map((l) => ({
    i: l.i,
    translationEn: localLineEn(l.textVi),
    glosses: localGlosses(l.textVi),
  }));

  const needAi = lines.filter((l, idx) => {
    const t = translated[idx]!;
    const words = splitWords(l.textVi);
    const glossOk = words.length > 0 && t.glosses.filter(Boolean).length >= words.length;
    return !t.translationEn.trim() || !glossOk;
  });

  let source: "local" | "server" | "mixed" = needAi.length ? "local" : "local";

  if (needAi.length && isAiConfigured()) {
    const aiLimited = await takeRateLimitToken(`mk-tr-ai:${key}`, { limit: 4, windowMs: 60_000 });
    if (!aiLimited.ok) {
      source = translated.some((t) => t.translationEn || t.glosses.some(Boolean)) ? "mixed" : "local";
      return NextResponse.json({
        ok: true,
        source,
        translated,
        message: "Rate-limited on automatic assist — filled what the local dictionary had.",
      });
    }

    const userPayload = needAi.map((l) => ({
      i: l.i,
      textVi: l.textVi,
      words: splitWords(l.textVi),
    }));

    const result = await chatJson({
      system: `You translate Vietnamese song lyrics for ÁMi Lingua karaoke (Southern learners).
Reply JSON only:
{"lines":[{"i":number,"translationEn":string,"glosses":string[]}]}
Rules:
- translationEn = one natural English phrase for the whole line (catalog full-line EN).
- glosses = one short English gloss per Vietnamese word in "words", SAME LENGTH and ORDER as words.
- Glosses are single words or very short phrases (like catalog contextualEnglish), not the full sentence repeated.
- Keep Vietnamese meaning; do not invent speaker identity.
- Never store or echo secrets. Concise.`,
      user: JSON.stringify({ lines: userPayload }),
      maxTokens: 2200,
    });

    if (result.ok) {
      const data = result.data as {
        lines?: { i?: unknown; translationEn?: unknown; glosses?: unknown }[];
      };
      const byI = new Map<number, { translationEn: string; glosses: string[] }>();
      for (const row of data.lines || []) {
        if (typeof row.i !== "number") continue;
        const translationEn =
          typeof row.translationEn === "string" ? row.translationEn.trim() : "";
        const glosses = Array.isArray(row.glosses)
          ? row.glosses.map((g) => (typeof g === "string" ? g.trim() : ""))
          : [];
        byI.set(row.i, { translationEn, glosses });
      }
      for (let idx = 0; idx < lines.length; idx++) {
        const l = lines[idx]!;
        const ai = byI.get(l.i);
        if (!ai) continue;
        const words = splitWords(l.textVi);
        const glosses = [...translated[idx]!.glosses];
        for (let j = 0; j < words.length; j++) {
          if (!glosses[j] && ai.glosses[j]) glosses[j] = ai.glosses[j]!;
        }
        while (glosses.length < words.length) glosses.push("");
        translated[idx] = {
          i: l.i,
          translationEn: translated[idx]!.translationEn || ai.translationEn,
          glosses: glosses.slice(0, words.length),
        };
      }
      source = translated.every(
        (t, idx) =>
          !needAi.some((n) => n.i === lines[idx]!.i) ||
          (Boolean(t.translationEn) && t.glosses.some(Boolean)),
      )
        ? needAi.length === lines.length
          ? "server"
          : "mixed"
        : "mixed";
    } else {
      source = translated.some((t) => t.translationEn || t.glosses.some(Boolean))
        ? "mixed"
        : "local";
    }
  } else if (needAi.length && !isAiConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: "translate_unavailable",
        message:
          "Automatic lyric translation isn’t configured. Paste English under each line — karaoke still works.",
        translated,
        source: "local",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({
    ok: true,
    source,
    translated,
    message: "Filled English under lyrics (line + word glosses).",
  });
}
