/** OpenAI list prices in USD per million tokens. */

type Rate = { input: number; cached: number; output: number };
export type ModelPricing = { text: Rate; audio: Rate; image: Rate; reservePerMinuteUsd: number };

const MINI: ModelPricing = {
  text: { input: 0.6, cached: 0.06, output: 2.4 },
  audio: { input: 10, cached: 0.3, output: 20 },
  image: { input: 0.8, cached: 0.08, output: 0 },
  reservePerMinuteUsd: 0.1,
};

function full(textOut: number): ModelPricing {
  return {
    text: { input: 4, cached: 0.4, output: textOut },
    audio: { input: 32, cached: 0.4, output: 64 },
    image: { input: 5, cached: 0.5, output: 0 },
    reservePerMinuteUsd: 0.4,
  };
}

/** Only models with known prices can run, so the budget always knows what it is counting. */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  "gpt-realtime-2.1-mini": MINI,
  "gpt-realtime-2.1": full(24),
  "gpt-realtime-1.5": full(16),
};

/** USD per minute of transcribed audio. */
export const TRANSCRIBE_PRICING: Record<string, number> = {
  "gpt-live-transcribe": 0.017,
  "gpt-transcribe": 0.0045,
};

export type Usage = {
  responses: number;
  inputText: number;
  inputAudio: number;
  inputImage: number;
  cachedText: number;
  cachedAudio: number;
  cachedImage: number;
  outputText: number;
  outputAudio: number;
  transcriptionSeconds: number;
};

export function emptyUsage(): Usage {
  return {
    responses: 0,
    inputText: 0,
    inputAudio: 0,
    inputImage: 0,
    cachedText: 0,
    cachedAudio: 0,
    cachedImage: 0,
    outputText: 0,
    outputAudio: 0,
    transcriptionSeconds: 0,
  };
}

const n = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});

/** Adds one `response.done` usage block. Tokens without a breakdown count as audio, the dearer kind. */
export function addResponseUsage(total: Usage, raw: unknown): Usage {
  const u = obj(raw);
  const inp = obj(u.input_token_details);
  const cached = obj(inp.cached_tokens_details);
  const out = obj(u.output_token_details);
  const inText = n(inp.text_tokens);
  const inImage = n(inp.image_tokens);
  const inAudio = Math.max(n(inp.audio_tokens), n(u.input_tokens) - inText - inImage);
  const outAudio = n(out.audio_tokens);
  const outText = Math.max(n(out.text_tokens), n(u.output_tokens) - outAudio);
  return {
    ...total,
    responses: total.responses + 1,
    inputText: total.inputText + inText,
    inputAudio: total.inputAudio + inAudio,
    inputImage: total.inputImage + inImage,
    cachedText: total.cachedText + Math.min(inText, n(cached.text_tokens)),
    cachedAudio: total.cachedAudio + Math.min(inAudio, n(cached.audio_tokens)),
    cachedImage: total.cachedImage + Math.min(inImage, n(cached.image_tokens)),
    outputText: total.outputText + outText,
    outputAudio: total.outputAudio + outAudio,
  };
}

/** Estimated input for a silent side response whose usage reports none. */
export const SIDE_INPUT_ESTIMATE: Record<string, number> = { translate: 300, recap: 2_000 };

export function withSideInput(total: Usage, topic: string | undefined, raw: unknown): Usage {
  const estimate = topic && Object.hasOwn(SIDE_INPUT_ESTIMATE, topic) ? SIDE_INPUT_ESTIMATE[topic]! : 0;
  const missing = Math.max(0, estimate - n(obj(raw).input_tokens));
  return missing ? { ...total, inputText: total.inputText + missing } : total;
}

export function addTranscriptionUsage(total: Usage, raw: unknown): Usage {
  const u = obj(raw);
  // Token-billed transcription counts one audio token per 100 ms.
  const seconds = u.type === "duration" ? n(u.seconds) : n(obj(u.input_token_details).audio_tokens) / 10;
  return { ...total, transcriptionSeconds: total.transcriptionSeconds + seconds };
}

/** Cost in whole micro-dollars. A price per million tokens is exactly micro-dollars per token. */
export function usageMicros(usage: Usage, model: string, transcribeModel: string | null): number {
  const p = MODEL_PRICING[model] ?? MODEL_PRICING["gpt-realtime-2.1"]!;
  const part = (rate: Rate, input: number, cached: number, output: number) =>
    (input - cached) * rate.input + cached * rate.cached + output * rate.output;
  const tokens =
    part(p.text, usage.inputText, usage.cachedText, usage.outputText) +
    part(p.audio, usage.inputAudio, usage.cachedAudio, usage.outputAudio) +
    part(p.image, usage.inputImage, usage.cachedImage, 0);
  const perMinute = transcribeModel ? (TRANSCRIBE_PRICING[transcribeModel] ?? 0.017) : 0.017;
  return Math.ceil(tokens + (usage.transcriptionSeconds / 60) * perMinute * 1_000_000);
}

export const toMicros = (usd: number) => Math.round(usd * 1_000_000);
export const toUsd = (micros: number) => micros / 1_000_000;
