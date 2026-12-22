import { NextResponse } from "next/server";
import { applyAddresseePronouns, parseTranslateContext } from "@/lib/quickTranslate/addressee";
import { lookupLocal, QT_MAX_CHARS } from "@/lib/quickTranslate";
import type { TranslateContext } from "@/lib/quickTranslate/types";
import { googleTranslateConfigured, translateWithGoogle } from "@/lib/quickTranslate/googleTranslate";
import {
  translationMaxInputLength,
  USAGE_LIMIT_MESSAGE,
} from "@/lib/quickTranslate/limits";
import {
  normalizeTranslateText,
  parseTranslateLang,
  type TranslateLang,
} from "@/lib/quickTranslate/translateText";
import {
  readTranslationCache,
  recordTranslateOutcome,
  releaseDailyChars,
  releaseGoogleChars,
  reserveDailyChars,
  reserveGoogleChars,
  writeTranslationCache,
} from "@/lib/quickTranslate/translateStore";
import {
  newViewerId,
  optionalTranslateIdentity,
  readCookie,
  TRANSLATE_VIEWER_COOKIE,
  translateIpKey,
  translateViewerKey,
  viewerCookieHeader,
} from "@/lib/quickTranslate/viewer";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";

/**
 * Quick Translator — Google Cloud Translation Basic v2 on the server.
 * Personal sentences are cached per viewer. Approved lesson phrases may use the local lexicon
 * and a shared cache. The API key never leaves the server. Failures are not cached.
 */

const NO_STORE = { "cache-control": "private, no-store" };

type ErrorBody = {
  ok: false;
  code: string;
  message: string;
  retryable?: boolean;
};

function jsonError(body: ErrorBody, status: number, extra?: HeadersInit) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...extra } });
}

function withViewerCookie(response: NextResponse, cookieId: string | null, issued: string | null) {
  if (!cookieId && issued) {
    response.headers.append("set-cookie", viewerCookieHeader(issued));
  }
  return response;
}

function publicMessage(code: string): { message: string; retryable: boolean; status: number } {
  switch (code) {
    case "missing_key":
      return {
        message: "Translation isn’t configured yet. You can still use lesson dictionary phrases.",
        retryable: false,
        status: 503,
      };
    case "invalid_key":
      return {
        message: "Translation isn’t available right now. Please try again later.",
        retryable: false,
        status: 503,
      };
    case "quota":
    case "usage_limit":
      return { message: USAGE_LIMIT_MESSAGE, retryable: true, status: 429 };
    case "timeout":
      return {
        message: "Translation timed out. Check your connection and try again.",
        retryable: true,
        status: 504,
      };
    case "offline":
      return {
        message: "No internet connection. Try again when you’re back online.",
        retryable: true,
        status: 503,
      };
    default:
      return {
        message: "Translation service is unavailable right now. Please try again.",
        retryable: true,
        status: 502,
      };
  }
}

export async function POST(request: Request) {
  const identity = await optionalTranslateIdentity(request);
  const existingCookie = readCookie(request, TRANSLATE_VIEWER_COOKIE);
  const issuedCookie = existingCookie ? null : newViewerId();
  const cookieId = existingCookie ?? issuedCookie;
  const viewerKey = translateViewerKey(request, identity, cookieId);
  const ipKey = `ip:${translateIpKey(request)}`;

  const limited = await takeRateLimitToken(`qt:${viewerKey}`, { limit: 30, windowMs: 60_000 });
  const ipLimited = limited.ok
    ? await takeRateLimitToken(`qt:${ipKey}`, { limit: 40, windowMs: 60_000 })
    : limited;
  if (!limited.ok || !ipLimited.ok) {
    const retryAfterSec = !limited.ok ? limited.retryAfterSec : ipLimited.ok ? 1 : ipLimited.retryAfterSec;
    return withViewerCookie(
      jsonError(
        {
          ok: false,
          code: "rate_limited",
          message: "Too many translations — wait a moment, then try again.",
          retryable: true,
        },
        429,
        { "retry-after": String(retryAfterSec) },
      ),
      existingCookie,
      issuedCookie,
    );
  }

  let text = "";
  let source: TranslateLang | null = null;
  let target: TranslateLang | null = null;
  let context: TranslateContext = "neutral";
  try {
    const body = (await request.json()) as {
      text?: unknown;
      source?: unknown;
      target?: unknown;
      context?: unknown;
    };
    text = typeof body.text === "string" ? normalizeTranslateText(body.text) : "";
    source = parseTranslateLang(body.source);
    target = parseTranslateLang(body.target);
    context = parseTranslateContext(body.context);
  } catch {
    return withViewerCookie(
      jsonError({ ok: false, code: "invalid", message: "Couldn’t read that request." }, 400),
      existingCookie,
      issuedCookie,
    );
  }

  if (!text) {
    return withViewerCookie(
      jsonError(
        { ok: false, code: "empty", message: "Type or paste a word or sentence to translate." },
        400,
      ),
      existingCookie,
      issuedCookie,
    );
  }

  const maxLen = translationMaxInputLength();
  if (text.length > maxLen) {
    return withViewerCookie(
      jsonError(
        {
          ok: false,
          code: "too_long",
          message: `Keep it under ${maxLen} characters.`,
        },
        413,
      ),
      existingCookie,
      issuedCookie,
    );
  }

  if (!source || !target || source === target) {
    return withViewerCookie(
      jsonError(
        {
          ok: false,
          code: "unsupported",
          message: "Choose Vietnamese and English as two different languages.",
        },
        400,
      ),
      existingCookie,
      issuedCookie,
    );
  }

  const direction = source === "vi" ? "vi_to_en" : "en_to_vi";
  if (text.length <= QT_MAX_CHARS) {
    const local = lookupLocal({ text, direction, context });
    if (local.ok) {
      await recordTranslateOutcome("local").catch(() => undefined);
      return withViewerCookie(
        NextResponse.json(
          {
            ok: true,
            original: text,
            translation: local.translation,
            source,
            target,
            cached: false,
            provider: "local",
            speakText: local.audio.speakText,
            nativePath: local.audio.nativePath,
            audioLabel: local.audio.label,
            contextNote: local.contextNote,
          },
          { headers: NO_STORE },
        ),
        existingCookie,
        issuedCookie,
      );
    }
  }

  // Personal sentences stay in a per-viewer cache. Lesson phrases already returned above.
  const scope = { kind: "viewer", viewerKey } as const;

  try {
    const cached = await readTranslationCache({ scope, text, source, target, context });
    if (cached) {
      await recordTranslateOutcome("cache").catch(() => undefined);
      return withViewerCookie(
        NextResponse.json(
          {
            ok: true,
            original: text,
            translation: cached,
            source,
            target,
            cached: true,
            provider: "cache",
          },
          { headers: NO_STORE },
        ),
        existingCookie,
        issuedCookie,
      );
    }
  } catch {
    // Cache read failure should not block a live translation.
  }

  if (!googleTranslateConfigured()) {
    const mapped = publicMessage("missing_key");
    return withViewerCookie(
      jsonError(
        { ok: false, code: "missing_key", message: mapped.message, retryable: mapped.retryable },
        mapped.status,
      ),
      existingCookie,
      issuedCookie,
    );
  }

  const reservation = await reserveGoogleChars(viewerKey, text.length);
  if (!reservation.ok) {
    const mapped = publicMessage("usage_limit");
    return withViewerCookie(
      jsonError(
        { ok: false, code: "usage_limit", message: mapped.message, retryable: true },
        mapped.status,
      ),
      existingCookie,
      issuedCookie,
    );
  }

  const ipReservation = await reserveDailyChars(ipKey, text.length);
  if (!ipReservation.ok) {
    await releaseGoogleChars(viewerKey, reservation).catch(() => undefined);
    const mapped = publicMessage("usage_limit");
    return withViewerCookie(
      jsonError(
        { ok: false, code: "usage_limit", message: mapped.message, retryable: true },
        mapped.status,
      ),
      existingCookie,
      issuedCookie,
    );
  }

  const google = await translateWithGoogle({ text, source, target });
  if (!google.ok) {
    await releaseGoogleChars(viewerKey, reservation).catch(() => undefined);
    await releaseDailyChars(ipKey, ipReservation).catch(() => undefined);
    const mapped = publicMessage(google.code);
    return withViewerCookie(
      jsonError(
        {
          ok: false,
          code: google.code,
          message: mapped.message,
          retryable: google.retryable,
        },
        mapped.status,
      ),
      existingCookie,
      issuedCookie,
    );
  }

  const adjusted =
    source === "en" && target === "vi"
      ? applyAddresseePronouns(text, google.translation, context)
      : { text: google.translation, changed: false, note: undefined };
  const translation = adjusted.text;

  try {
    await writeTranslationCache({
      scope,
      text,
      source,
      target,
      translation,
      context,
    });
  } catch {
    // A successful translation still returns if the cache write fails.
  }
  await recordTranslateOutcome("google").catch(() => undefined);

  return withViewerCookie(
    NextResponse.json(
      {
        ok: true,
        original: text,
        translation,
        source,
        target,
        cached: false,
        provider: "google",
        contextNote: adjusted.changed ? adjusted.note : undefined,
      },
      { headers: NO_STORE },
    ),
    existingCookie,
    issuedCookie,
  );
}
