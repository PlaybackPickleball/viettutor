import type { SessionSetup } from "./catalog";
import type { LiveTutorConfig } from "./config";
import { buildInstructions, type SessionContext } from "./instructions";
import { MAX_RESPONSE_TOKENS } from "./protocol";


export function sessionPayload(config: LiveTutorConfig, setup: SessionSetup, ctx: SessionContext) {
  const typed = setup.mode === "typed";
  const transcribe = typed ? null : config.transcribeModel;
  return {
    type: "realtime",
    model: config.model,
    instructions: buildInstructions(ctx, setup.mode),
    output_modalities: ["audio"],
    max_output_tokens: MAX_RESPONSE_TOKENS,
    ...(config.model.startsWith("gpt-realtime-2") ? { reasoning: { effort: "low" } } : {}),
    tracing: null,
    tools: [],
    audio: {
      input: {
        noise_reduction: { type: "near_field" },
        transcription: transcribe
          ? {
              model: transcribe,
              languages: ["vi", "en"],
              prompt: "A learner practicing Southern Vietnamese with a tutor, sometimes asking in English.",
            }
          : null,
        turn_detection:
          setup.mode === "hands_free"
            ? {
                type: "server_vad",
                threshold: 0.55,
                prefix_padding_ms: 400,
                silence_duration_ms: setup.level === "conversational" ? Math.round(config.silenceMs * 0.75) : config.silenceMs,
                create_response: true,
                interrupt_response: true,
              }
            : null,
      },
      output: {
        voice: config.voices[setup.tutor],
        speed: setup.level === "beginner" ? 0.92 : 1,
      },
    },
  };
}

export type CallResult =
  | { ok: true; sdp: string; callId: string }
  | { ok: false; status: number; uncertain: boolean };

export async function createCall(
  config: LiveTutorConfig,
  sdp: string,
  session: object,
  safetyIdentifier: string,
): Promise<CallResult> {
  const form = new FormData();
  form.set("sdp", sdp);
  form.set("session", JSON.stringify(session));
  let res: Response;
  try {
    res = await fetch(`${config.baseUrl}/realtime/calls`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "OpenAI-Safety-Identifier": safetyIdentifier },
      body: form,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 504, uncertain: true };
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    return { ok: false, status: res.status, uncertain: res.status >= 500 };
  }
  const callId = res.headers.get("location")?.split("/").pop() ?? "";
  const answer = await res.text().catch(() => "");
  if (!/^[A-Za-z0-9_-]{4,128}$/.test(callId)) return { ok: false, status: 502, uncertain: true };
  if (!answer.startsWith("v=0")) {
    await hangUp(config, callId);
    return { ok: false, status: 502, uncertain: true };
  }
  return { ok: true, sdp: answer, callId };
}

/** True once the provider confirms the call is gone. */
export async function hangUp(config: Pick<LiveTutorConfig, "baseUrl" | "apiKey">, callId: string): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(`${config.baseUrl}/realtime/calls/${encodeURIComponent(callId)}/hangup`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.apiKey}` },
        signal: AbortSignal.timeout(8_000),
        cache: "no-store",
      });
      await res.body?.cancel().catch(() => undefined);
      if (res.ok || res.status === 404 || res.status === 410) return true;
      if (res.status === 401 || res.status === 403) return false;
    } catch {
      /* Try again. */
    }
    await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
  }
  return false;
}
