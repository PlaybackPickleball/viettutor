/** Browser speech for Quick Translator. No paid TTS. Vietnamese is never read with an English voice. */

import type { TranslateLang } from "./translateText";

type RecResult = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
  resultIndex?: number;
};

type RecInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecResult) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function recognitionCtor(): (new () => RecInstance) | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: new () => RecInstance;
    webkitSpeechRecognition?: new () => RecInstance;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function translatorSpeechAvailable(): boolean {
  return recognitionCtor() != null;
}

export async function requestTranslatorMic(): Promise<"granted" | "denied" | "unavailable"> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return recognitionCtor() ? "granted" : "unavailable";
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    return "granted";
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") return "denied";
    if (name === "NotFoundError") return "unavailable";
    return "denied";
  }
}

export function listenForTranslatorSpeech(lang: TranslateLang): {
  stop: () => void;
  done: Promise<{ text: string | null; error: string | null }>;
} {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    return {
      stop: () => undefined,
      done: Promise.resolve({
        text: null,
        error: "Voice input isn’t supported in this browser. You can still type or paste.",
      }),
    };
  }

  const rec = new Ctor();
  rec.lang = lang === "vi" ? "vi-VN" : "en-US";
  rec.interimResults = false;
  rec.continuous = false;

  let settled = false;
  let resolveDone: (value: { text: string | null; error: string | null }) => void = () => undefined;
  const done = new Promise<{ text: string | null; error: string | null }>((resolve) => {
    resolveDone = resolve;
  });

  const finish = (value: { text: string | null; error: string | null }) => {
    if (settled) return;
    settled = true;
    resolveDone(value);
  };

  rec.onresult = (event) => {
    const text = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
    finish({ text: text || null, error: text ? null : "Didn’t catch that. Try speaking again." });
  };
  rec.onerror = (event) => {
    const code = event.error ?? "";
    if (code === "not-allowed" || code === "service-not-allowed") {
      finish({
        text: null,
        error: "Microphone permission was denied. You can still type or paste.",
      });
      return;
    }
    if (code === "no-speech") {
      finish({ text: null, error: "Didn’t hear anything. Try again, or type instead." });
      return;
    }
    finish({ text: null, error: "Voice input stopped. You can type or paste instead." });
  };
  rec.onend = () => {
    finish({ text: null, error: "Didn’t catch that. Try speaking again." });
  };

  try {
    rec.start();
  } catch {
    finish({ text: null, error: "Voice input couldn’t start. You can type or paste." });
  }

  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        rec.abort();
      }
    },
    done,
  };
}

function voicesReady(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !window.speechSynthesis) return Promise.resolve([]);
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);
  return new Promise((resolve) => {
    const finish = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.onvoiceschanged = finish;
    window.setTimeout(finish, 400);
  });
}

function pickVoice(voices: SpeechSynthesisVoice[], lang: TranslateLang): SpeechSynthesisVoice | null {
  if (lang === "vi") {
    return (
      voices.find((voice) => voice.lang.toLowerCase() === "vi-vn") ||
      voices.find((voice) => voice.lang.toLowerCase().startsWith("vi")) ||
      null
    );
  }
  return (
    voices.find((voice) => voice.lang.toLowerCase() === "en-us") ||
    voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ||
    null
  );
}

export async function speakTranslatorText(
  text: string,
  lang: TranslateLang,
  nativePath?: string | null,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const trimmed = text.trim();
  if (!trimmed && !nativePath) {
    return { ok: false, message: "Nothing to play." };
  }

  if (nativePath) {
    try {
      await playNative(nativePath);
      return { ok: true };
    } catch {
      // Fall through to a matching device voice.
    }
  }

  if (typeof window === "undefined" || !window.speechSynthesis) {
    return { ok: false, message: "Pronunciation isn’t available on this device." };
  }

  const voices = await voicesReady();
  if (voices.length === 0) {
    return { ok: false, message: "Pronunciation isn’t available on this device." };
  }
  const voice = pickVoice(voices, lang);
  if (lang === "vi" && !voice) {
    return {
      ok: false,
      message:
        "No Vietnamese voice is installed on this device. Add a Vietnamese voice in system settings to hear pronunciation.",
    };
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(trimmed);
  utter.lang = lang === "vi" ? "vi-VN" : "en-US";
  if (voice) utter.voice = voice;
  utter.rate = 0.92;

  try {
    await new Promise<void>((resolve, reject) => {
      utter.onend = () => resolve();
      utter.onerror = () => reject(new Error("Speech failed"));
      window.speechSynthesis.speak(utter);
    });
    return { ok: true };
  } catch {
    return { ok: false, message: "Pronunciation failed. Try again, or copy the text." };
  }
}

function playNative(path: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(path);
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("Native audio missing"));
    void audio.play().catch(reject);
  });
}

export function stopTranslatorSpeech() {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}
