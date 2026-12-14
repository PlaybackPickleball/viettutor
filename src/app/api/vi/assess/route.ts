import { NextResponse } from "next/server";
import {
  callDeepgramVietnameseListen,
  deepgramConfigured,
  isDeepgramAudioMime,
} from "@/lib/vi/deepgramAssess";
import { feedbackUnavailable, fromDeepgramTranscript } from "@/lib/vi/feedback";
import {
  gateViAssess,
  MAX_VI_AUDIO_BASE64_CHARS,
  MAX_VI_AUDIO_BYTES,
  MIN_VI_AUDIO_BYTES,
  recordViTranscriptionUse,
} from "@/lib/vi/publicAssessGuard";
import { analyzeToneExperimental } from "@/lib/vi/toneExperimental";
import {
  VI_TRANSCRIPT_MATCH_ENABLED,
  VI_TRANSCRIPT_MATCH_OFF_TIP,
} from "@/lib/vi/transcriptMatch";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Legacy Deepgram Vietnamese transcription match route.
 * Product default: disabled (no Deepgram spend). Left inert for cheap rollback.
 * Never logs or stores audio bodies.
 */
export async function POST(request: Request) {
  if (!VI_TRANSCRIPT_MATCH_ENABLED) {
    return NextResponse.json(
      {
        ok: true,
        code: "disabled",
        feedback: feedbackUnavailable(VI_TRANSCRIPT_MATCH_OFF_TIP, "unavailable"),
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const gate = await gateViAssess(request);
  if (!gate.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: gate.code,
        feedback: feedbackUnavailable(gate.tip),
      },
      {
        status: gate.status,
        headers: {
          "cache-control": "private, no-store",
          "retry-after": String(gate.retryAfterSec),
        },
      },
    );
  }

  let body: {
    expected?: string;
    mime?: string | null;
    audioBase64?: string | null;
    dialect?: string | null;
    itemId?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", feedback: feedbackUnavailable("Could not read the request.") },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const expected = typeof body.expected === "string" ? body.expected.trim() : "";
  if (!expected || expected.length > 80) {
    return NextResponse.json(
      {
        ok: false,
        code: "bad_request",
        feedback: feedbackUnavailable("Missing Vietnamese reference text."),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const mime = typeof body.mime === "string" ? body.mime : "";
  const audioBase64 = typeof body.audioBase64 === "string" ? body.audioBase64 : "";
  const dialect = body.dialect === "northern" ? "northern" : "southern";

  // Never log audioBase64 / buffers — size checks only.
  if (audioBase64.length > MAX_VI_AUDIO_BASE64_CHARS) {
    return NextResponse.json(
      {
        ok: false,
        code: "too_large",
        feedback: feedbackUnavailable(
          "Recording is too long for a short word check. Try a shorter take.",
          "unavailable",
          expected,
        ),
      },
      { status: 413, headers: { "cache-control": "private, no-store" } },
    );
  }

  if (!deepgramConfigured()) {
    return NextResponse.json(
      {
        ok: true,
        code: "not_configured",
        feedback: feedbackUnavailable(
          "Deepgram Vietnamese transcription is not configured. Recording and playback still work — we will not invent a score.",
          "unavailable",
          expected,
        ),
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  if (!audioBase64 || !isDeepgramAudioMime(mime)) {
    return NextResponse.json(
      {
        ok: true,
        code: "format_unsupported",
        feedback: feedbackUnavailable(
          "Unable to assess reliably — this browser audio format is not supported. Try again after the take converts to WAV.",
          "format_unsupported",
          expected,
        ),
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const audio = Buffer.from(audioBase64, "base64");
    if (audio.byteLength > MAX_VI_AUDIO_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          code: "too_large",
          feedback: feedbackUnavailable(
            "Recording is too long for a short word check. Try a shorter take.",
            "unavailable",
            expected,
          ),
        },
        { status: 413, headers: { "cache-control": "private, no-store" } },
      );
    }
    if (audio.byteLength < MIN_VI_AUDIO_BYTES) {
      return NextResponse.json(
        {
          ok: true,
          code: "silence",
          feedback: feedbackUnavailable(
            "Unable to assess reliably — that take was too short or silent.",
            "silence",
            expected,
          ),
        },
        { headers: { "cache-control": "private, no-store" } },
      );
    }

    const provider = await callDeepgramVietnameseListen({ audio, mime });
    await recordViTranscriptionUse();

    const feedback = fromDeepgramTranscript({
      expected,
      httpOk: provider.httpOk,
      transcript: provider.transcript,
      confidence: provider.confidence,
    });
    const tone = analyzeToneExperimental({
      expectedText: expected,
      dialect,
    });

    return NextResponse.json(
      {
        ok: true,
        code: "ok",
        feedback: {
          ...feedback,
          toneScore: tone.toneScore,
          toneStatus: tone.status === "not_validated" ? "not_validated" : "unavailable",
          experimentalLabel:
            feedback.experimentalLabel ??
            (tone.status === "not_validated" ? tone.experimentalLabel : undefined),
          itemId: typeof body.itemId === "string" ? body.itemId : null,
          dialect,
        },
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        ok: true,
        code: "provider_error",
        feedback: feedbackUnavailable(
          "Unable to assess reliably — please try again.",
          "unavailable",
          expected,
        ),
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  }
}
