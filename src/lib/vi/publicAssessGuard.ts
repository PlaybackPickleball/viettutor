import { createHash } from "crypto";
import { getIdentity, type VerifiedIdentity } from "../../../cursor/identity";
import { sql } from "@/lib/db";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

/** Short syllable/word takes — ~5–8s wav/webm after base64. */
export const MAX_VI_AUDIO_BASE64_CHARS = 400_000;
export const MAX_VI_AUDIO_BYTES = 280_000;
export const MIN_VI_AUDIO_BYTES = 400;

/** Per-visitor sliding windows. */
export const VI_ASSESS_PER_MIN = 12;
export const VI_ASSESS_PER_HOUR = 60;

/** Hard app-wide Deepgram spend guard (UTC day). */
export const VI_ASSESS_DAILY_APP_CAP = 2_000;

export type ViAssessGateOk = { ok: true; viewerKey: string };
export type ViAssessGateFail = {
  ok: false;
  status: 429;
  code: "rate_limited" | "daily_cap";
  tip: string;
  retryAfterSec: number;
};

function clientIp(request: Request): string {
  const xf = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xf) return xf;
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  return "unknown";
}

/** Stable opaque visitor key — never log raw IP or audio. */
export function visitorKeyFromRequest(
  request: Request,
  identity: VerifiedIdentity | null,
): string {
  if (identity) {
    if (identity.kind === "person" && identity.userId) return `u:${identity.userId}`;
    return `k:${identity.idp.sub}`;
  }
  const ip = clientIp(request);
  const hash = createHash("sha256").update(`vi-assess:${ip}`).digest("hex").slice(0, 24);
  return `anon:${hash}`;
}

/** Optional Cursor identity — anonymous public visitors are allowed. */
export async function optionalViIdentity(
  request: Request,
): Promise<VerifiedIdentity | null> {
  const identity = await getIdentity(request);
  return identity.verified ? identity : null;
}

export async function gateViAssess(request: Request): Promise<ViAssessGateOk | ViAssessGateFail> {
  const identity = await optionalViIdentity(request);
  const viewerKey = visitorKeyFromRequest(request, identity);

  const perMin = await takeRateLimitToken(`vi-assess-min:${viewerKey}`, {
    limit: VI_ASSESS_PER_MIN,
    windowMs: 60_000,
  });
  if (!perMin.ok) {
    return {
      ok: false,
      status: 429,
      code: "rate_limited",
      tip: "Too many transcription checks — wait a moment, then try again. Recording and playback still work.",
      retryAfterSec: perMin.retryAfterSec,
    };
  }

  const perHour = await takeRateLimitToken(`vi-assess-hour:${viewerKey}`, {
    limit: VI_ASSESS_PER_HOUR,
    windowMs: 60 * 60_000,
  });
  if (!perHour.ok) {
    return {
      ok: false,
      status: 429,
      code: "rate_limited",
      tip: "Transcription limit for this hour — try again later. Recording and playback still work; we will not invent a score.",
      retryAfterSec: perHour.retryAfterSec,
    };
  }

  const day = new Date().toISOString().slice(0, 10);
  try {
    const rows = await sql<{ call_count: number }>(
      `select call_count from vi_transcription_daily where day_utc = $1::date`,
      [day],
    );
    const count = rows[0]?.call_count ?? 0;
    if (count >= VI_ASSESS_DAILY_APP_CAP) {
      return {
        ok: false,
        status: 429,
        code: "daily_cap",
        tip: "Transcription is temporarily unavailable (daily limit reached). Recording and playback still work — we will not invent a score.",
        retryAfterSec: 3600,
      };
    }
  } catch {
    // DB unavailable — fall through; memory rate limits still apply.
  }

  return { ok: true, viewerKey };
}

/** Increment after a successful Deepgram round-trip (not on validation errors). */
export async function recordViTranscriptionUse(): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  try {
    await sql(
      `insert into vi_transcription_daily (day_utc, call_count, updated_at)
       values ($1::date, 1, now())
       on conflict (day_utc) do update set
         call_count = vi_transcription_daily.call_count + 1,
         updated_at = now()`,
      [day],
    );
  } catch {
    // ignore — cap is best-effort when DB is down
  }
}
