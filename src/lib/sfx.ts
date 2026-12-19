/**
 * Local quiz / practice sound effects (bundled MP3 only — no Deepgram / TTS fees).
 * Toggle is independent of lesson Vietnamese audio.
 */

import type { KeyValueStore } from "@/lib/experience/store";

export type AnswerCue = "correct" | "retry";

export const SFX_PREF_KEY = "ami-lingua.sfx.v1";

/** Bump when replacing the correct cue so browsers drop the prior clip. */
export const SFX_CORRECT_CACHE_BUST = "correct-upload-1";
/** Bump when replacing the retry/wrong cue so browsers drop the prior clip. */
export const SFX_RETRY_CACHE_BUST = "retry-upload-1";

export const SFX_URLS: Record<AnswerCue, string> = {
  correct: `/audio/sfx/correct.mp3?v=${SFX_CORRECT_CACHE_BUST}`,
  retry: `/audio/sfx/retry.mp3?v=${SFX_RETRY_CACHE_BUST}`,
};

type SfxPref = {
  version: 1;
  enabled: boolean;
};

let audioCtx: AudioContext | null = null;
let unlocked = false;
const elementPool: Partial<Record<AnswerCue, HTMLAudioElement>> = {};

function parsePref(raw: string | null): SfxPref | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SfxPref>;
    if (parsed.version !== 1) return null;
    return { version: 1, enabled: parsed.enabled !== false };
  } catch {
    return null;
  }
}

/** Default on — learners hear cues until they turn them off in Settings. */
export function loadSfxEnabled(store: KeyValueStore): boolean {
  const pref = parsePref(store.getItem(SFX_PREF_KEY));
  return pref?.enabled ?? true;
}

export function setSfxEnabled(store: KeyValueStore, enabled: boolean): boolean {
  const next: SfxPref = { version: 1, enabled: Boolean(enabled) };
  store.setItem(SFX_PREF_KEY, JSON.stringify(next));
  return next.enabled;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

/**
 * Safari often blocks Audio until a user gesture. Call from click/touch handlers
 * (or let playAnswerCue do it on the same tap that grades an answer).
 * Only resumes AudioContext + preloads — avoid muted play/pause races (AbortError).
 */
export function unlockSfx(): void {
  if (typeof window === "undefined" || unlocked) return;
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
  for (const cue of Object.keys(SFX_URLS) as AnswerCue[]) {
    ensureElement(cue);
  }
  unlocked = true;
}

function ensureElement(cue: AnswerCue): HTMLAudioElement {
  let el = elementPool[cue];
  if (!el) {
    el = new Audio(SFX_URLS[cue]);
    el.preload = "auto";
    el.setAttribute("playsinline", "true");
    elementPool[cue] = el;
  }
  return el;
}

export type PlayAnswerCueOptions = {
  /**
   * When true, skip the chime so a Vietnamese voice clip or Má reply
   * can play clearly without overlapping SFX.
   */
  voiceQueued?: boolean;
  /** Override preference lookup (tests / one-off). */
  enabled?: boolean;
  store?: KeyValueStore;
};

/**
 * Play a short correct/retry cue once after an answer is checked.
 * No-ops when SFX are off, voice is queued, or audio is unavailable.
 * Visual feedback must still render independently.
 */
export function playAnswerCue(cue: AnswerCue, opts?: PlayAnswerCueOptions): void {
  if (typeof window === "undefined") return;
  if (opts?.voiceQueued) return;

  const enabled =
    opts?.enabled ??
    loadSfxEnabled(opts?.store ?? (typeof window !== "undefined" ? window.localStorage : { getItem: () => null, setItem: () => undefined }));
  if (!enabled) return;

  unlockSfx();

  try {
    const el = ensureElement(cue);
    el.pause();
    el.currentTime = 0;
    el.volume = cue === "correct" ? 0.55 : 0.45;
    void el.play().catch(() => undefined);
  } catch {
    /* never block grading UI */
  }
}

/** Test helper — reset module singletons between unit tests. */
export function __resetSfxForTests(): void {
  unlocked = false;
  if (audioCtx) {
    void audioCtx.close().catch(() => undefined);
    audioCtx = null;
  }
  for (const key of Object.keys(elementPool) as AnswerCue[]) {
    delete elementPool[key];
  }
}
