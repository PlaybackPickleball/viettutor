import type { ViPronunciationFeedback } from "./feedback";
import { feedbackUnavailable } from "./feedback";
import {
  VI_TRANSCRIPT_MATCH_ENABLED,
  VI_TRANSCRIPT_MATCH_OFF_TIP,
} from "./transcriptMatch";
import { blobToBase64, blobToWavBlob } from "./wavEncode";

export type ViAssessClientResult = ViPronunciationFeedback & {
  itemId?: string | null;
  dialect?: "southern" | "northern";
};

type StatusPayload = {
  pronunciation?: boolean;
  authRequired?: boolean;
};

type AssessPayload = {
  ok?: boolean;
  code?: string;
  feedback?: ViAssessClientResult;
};

async function deepgramReady(): Promise<
  { ok: true } | { ok: false; tip: string; status: ViPronunciationFeedback["status"] }
> {
  if (!VI_TRANSCRIPT_MATCH_ENABLED) {
    return {
      ok: false,
      tip: VI_TRANSCRIPT_MATCH_OFF_TIP,
      status: "unavailable",
    };
  }
  try {
    const res = await fetch("/api/vi/status", { cache: "no-store" });
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        tip: "Sign-in is required for transcription on this host. Recording and playback still work — we will not invent a score.",
        status: "unavailable",
      };
    }
    if (res.status === 429) {
      return {
        ok: false,
        tip: "Transcription is temporarily unavailable — try again shortly. Recording and playback still work.",
        status: "unavailable",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        tip: "Unable to check transcription status — please try again. Recording and playback still work.",
        status: "unavailable",
      };
    }
    const data = (await res.json()) as StatusPayload;
    if (!data.pronunciation) {
      return {
        ok: false,
        tip: VI_TRANSCRIPT_MATCH_OFF_TIP,
        status: "unavailable",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      tip: "Unable to reach transcription status — please try again. Recording and playback still work.",
      status: "unavailable",
    };
  }
}

function tipForAssessHttp(status: number, code: string | undefined): string {
  if (status === 429 || code === "daily_cap") {
    if (code === "daily_cap") {
      return "Transcription is temporarily unavailable (daily limit reached). Recording and playback still work — we will not invent a score.";
    }
    return "Too many transcription checks — wait a moment, then try again. Recording and playback still work.";
  }
  if (status === 401 || status === 403) {
    return "Sign-in is required for transcription on this host. Recording and playback still work — we will not invent a score.";
  }
  if (status === 413 || code === "too_large") {
    return "Recording is too long for a short word check. Try a shorter take.";
  }
  return "Unable to assess reliably — please try again.";
}

/**
 * Client helper for optional Deepgram assess.
 * Product default: VI_TRANSCRIPT_MATCH_ENABLED is false — no network, no fee.
 * Never invents pronunciation scores.
 */
export async function assessVietnamesePronunciation(args: {
  expected: string;
  mime: string;
  audio: Blob;
  itemId?: string;
  dialect?: "southern" | "northern";
}): Promise<ViAssessClientResult> {
  const ready = await deepgramReady();
  if (!ready.ok) {
    return feedbackUnavailable(ready.tip, ready.status, args.expected);
  }

  let mime = args.mime;
  let audio = args.audio;
  const lower = mime.toLowerCase();
  const formatReady =
    lower.includes("audio/wav") ||
    lower.includes("audio/wave") ||
    lower.includes("audio/ogg") ||
    lower.includes("audio/opus") ||
    lower.includes("audio/mpeg") ||
    lower.includes("audio/mp3") ||
    lower.includes("audio/webm") ||
    lower.includes("audio/mp4");

  if (!formatReady || lower.includes("audio/webm") || lower.includes("audio/mp4")) {
    try {
      audio = await blobToWavBlob(args.audio);
      mime = "audio/wav";
    } catch {
      if (!formatReady) {
        return feedbackUnavailable(
          "Unable to assess reliably — this browser audio format could not be converted. Compare by ear, then try again.",
          "format_unsupported",
          args.expected,
        );
      }
    }
  }

  try {
    const audioBase64 = await blobToBase64(audio);
    const res = await fetch("/api/vi/assess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expected: args.expected,
        mime,
        audioBase64,
        dialect: args.dialect ?? "southern",
        itemId: args.itemId ?? null,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as AssessPayload;
    if (!res.ok) {
      return feedbackUnavailable(
        tipForAssessHttp(res.status, data.code),
        "unavailable",
        args.expected,
      );
    }
    if (!data.ok || !data.feedback) {
      return feedbackUnavailable(
        tipForAssessHttp(res.status, data.code),
        "unavailable",
        args.expected,
      );
    }
    return data.feedback;
  } catch {
    return feedbackUnavailable(
      "Unable to assess reliably — please try again.",
      "unavailable",
      args.expected,
    );
  }
}
