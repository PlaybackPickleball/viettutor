import { MODEL_PRICING, TRANSCRIBE_PRICING, toMicros } from "./pricing";

export const DEFAULT_MODEL = "gpt-realtime-2.1-mini";
export const DEFAULT_VOICE_FEMALE = "marin";
export const DEFAULT_VOICE_MALE = "cedar";
export const DEFAULT_TRANSCRIBE_MODEL = "gpt-live-transcribe";

/** The session route lives at most 300 s, and its watchdog must outlast the call. */
export const MAX_SESSION_SECONDS = 240;

export type PilotInvite = { learnerId: string; code: string };

export type LiveTutorConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  voices: { female: string; male: string };
  transcribeModel: string | null;
  invites: PilotInvite[];
  dailySeconds: number;
  maxSessionSeconds: number;
  maxStartsPerDay: number;
  maxConcurrent: number;
  dailyBudgetMicros: number;
  monthlyBudgetMicros: number;
  reserveMicrosPerMinute: number;
  silenceMs: number;
  watchdog: "external" | "in-process";
  watchdogSecret: string | null;
};

export type ConfigResult =
  | { ok: true; config: LiveTutorConfig }
  | { ok: false; reason: "disabled" | "missing_key" | "misconfigured"; detail: string };

const env = (name: string) => process.env[name]?.trim() ?? "";

function readNumber(name: string, fallback: number, min: number, max: number): number {
  const raw = env(name);
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${name} is out of range`);
  return value;
}

/** `learner:code,other:code`. Short codes are refused because this guards a paid API. */
export function parseInvites(raw: string): PilotInvite[] {
  const invites: PilotInvite[] = [];
  for (const entry of raw.split(/[,\n]/)) {
    const item = entry.trim();
    if (!item) continue;
    const at = item.indexOf(":");
    const learnerId = item.slice(0, at).trim();
    const code = item.slice(at + 1).trim();
    if (at < 1 || !/^[a-zA-Z0-9_-]{1,40}$/.test(learnerId) || code.length < 12 || code.length > 128) {
      throw new Error("LIVE_TUTOR_PILOT_INVITES has an invalid entry");
    }
    if (invites.some((i) => i.learnerId === learnerId || i.code === code)) {
      throw new Error("LIVE_TUTOR_PILOT_INVITES has a duplicate entry");
    }
    invites.push({ learnerId, code });
  }
  return invites;
}

function voice(name: string, fallback: string): string {
  const value = env(name) || fallback;
  if (!/^[a-z0-9_-]{1,64}$/i.test(value)) throw new Error(`${name} is not a voice id`);
  return value;
}

export function loadLiveTutorConfig(): ConfigResult {
  if (env("LIVE_TUTOR_ENABLED") !== "1") return { ok: false, reason: "disabled", detail: "not enabled" };
  const apiKey = env("OPENAI_API_KEY");
  try {
    const invites = parseInvites(env("LIVE_TUTOR_PILOT_INVITES"));
    if (invites.length === 0) return { ok: false, reason: "disabled", detail: "no pilot users" };

    const watchdog = env("LIVE_TUTOR_WATCHDOG");
    if (watchdog !== "external" && watchdog !== "in-process") {
      throw new Error("LIVE_TUTOR_WATCHDOG must be external or in-process");
    }
    const watchdogSecret = env("LIVE_TUTOR_WATCHDOG_SECRET") || null;
    if (watchdog === "external" && (watchdogSecret?.length ?? 0) < 24) {
      throw new Error("LIVE_TUTOR_WATCHDOG_SECRET is required");
    }

    const model = env("LIVE_TUTOR_MODEL") || DEFAULT_MODEL;
    if (!Object.hasOwn(MODEL_PRICING, model)) throw new Error("LIVE_TUTOR_MODEL is not a supported model");
    const transcribe = env("LIVE_TUTOR_TRANSCRIBE_MODEL") || DEFAULT_TRANSCRIBE_MODEL;
    if (transcribe !== "off" && !Object.hasOwn(TRANSCRIBE_PRICING, transcribe)) {
      throw new Error("LIVE_TUTOR_TRANSCRIBE_MODEL is not a supported model");
    }

    const dailySeconds = Math.round(readNumber("LIVE_TUTOR_DAILY_MINUTES", 3, 0.5, 120) * 60);
    const maxSessionSeconds = Math.min(
      dailySeconds,
      Math.round(readNumber("LIVE_TUTOR_MAX_SESSION_SECONDS", MAX_SESSION_SECONDS, 10, MAX_SESSION_SECONDS)),
    );
    const reserve = readNumber(
      "LIVE_TUTOR_RESERVE_USD_PER_MINUTE",
      MODEL_PRICING[model]!.reservePerMinuteUsd,
      0.01,
      5,
    );
    const config: LiveTutorConfig = {
      apiKey,
      baseUrl: "https://api.openai.com/v1",
      model,
      voices: {
        female: voice("LIVE_TUTOR_VOICE_FEMALE", DEFAULT_VOICE_FEMALE),
        male: voice("LIVE_TUTOR_VOICE_MALE", DEFAULT_VOICE_MALE),
      },
      transcribeModel: transcribe === "off" ? null : transcribe,
      invites,
      dailySeconds,
      maxSessionSeconds,
      maxStartsPerDay: Math.round(readNumber("LIVE_TUTOR_MAX_STARTS_PER_DAY", 6, 1, 50)),
      maxConcurrent: Math.round(readNumber("LIVE_TUTOR_MAX_CONCURRENT", 3, 1, 50)),
      dailyBudgetMicros: toMicros(readNumber("LIVE_TUTOR_DAILY_BUDGET_USD", 3, 0, 1000)),
      monthlyBudgetMicros: toMicros(readNumber("LIVE_TUTOR_MONTHLY_BUDGET_USD", 25, 0, 10000)),
      reserveMicrosPerMinute: toMicros(reserve),
      silenceMs: Math.round(readNumber("LIVE_TUTOR_SILENCE_MS", 1800, 500, 5000)),
      watchdog,
      watchdogSecret,
    };
    if (!apiKey) return { ok: false, reason: "missing_key", detail: "OPENAI_API_KEY is not set" };
    return { ok: true, config };
  } catch (error) {
    return {
      ok: false,
      reason: "misconfigured",
      detail: error instanceof Error ? error.message : "invalid configuration",
    };
  }
}
