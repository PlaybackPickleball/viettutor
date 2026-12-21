"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { BrandMark } from "@/components/BrandMark";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import {
  guessDirection,
  lookupLocal,
  oppositeDirection,
  QT_CONTEXT_LABELS,
  QT_MAX_CHARS,
  type QuickTranslateHit,
  type TranslateContext,
  type TranslateDirection,
} from "@/lib/quickTranslate";

/**
 * Quick Translate v1 — type/paste only.
 * v2 (not wired): Speak fills the same editable box for correction before translate;
 * optional; disclose audio upload; typing fallback; never wire to Tone Practice / Deepgram.
 */

type PlayState = "idle" | "playing" | "unavailable";

export function QuickTranslateClient({ autofocus = true }: { autofocus?: boolean }) {
  const inputId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [direction, setDirection] = useState<TranslateDirection>("en_to_vi");
  const [context, setContext] = useState<TranslateContext>("neutral");
  const [result, setResult] = useState<QuickTranslateHit | null>(null);
  /** True when the card is a kept previous hit after a failed/new edit attempt. */
  const [resultIsPrevious, setResultIsPrevious] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const [playState, setPlayState] = useState<PlayState>("idle");
  const [playError, setPlayError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [audioSourceNote, setAudioSourceNote] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    if (autofocus) {
      inputRef.current?.focus();
    }
    return () => stopSpeaking();
  }, [autofocus]);

  function swap() {
    setDirection((d) => oppositeDirection(d));
    if (result?.ok) {
      // Keep last result visible; direction label updates for the next translate.
    }
  }

  function runTranslate(raw?: string) {
    const query = (raw ?? text).trim();
    setError(null);
    setPlayError(null);
    setCopied(false);
    if (!query) {
      setError("Type or paste a word or short sentence.");
      return;
    }

    const id = ++requestId.current;
    setResult(null);
    setResultIsPrevious(false);
    startTransition(() => {
      void (async () => {
        const local = lookupLocal({ text: query, direction, context });
        if (id !== requestId.current) return;
        if (local.ok) {
          setResult(local);
          setResultIsPrevious(false);
          setAudioSourceNote(local.audio.label);
          return;
        }

        try {
          const res = await fetch("/api/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: query, direction, context }),
          });
          const data = (await res.json()) as QuickTranslateHit | {
            ok: false;
            message?: string;
            localOnly?: boolean;
          };
          if (id !== requestId.current) return;
          if (data && "ok" in data && data.ok) {
            setResult(data);
            setResultIsPrevious(false);
            setAudioSourceNote(data.audio.label);
            return;
          }
          setResultIsPrevious(false);
          setError(
            (data && "message" in data && data.message) ||
              local.message ||
              "Translation unavailable.",
          );
        } catch {
          if (id !== requestId.current) return;
          setError(
            local.message ||
              "Couldn’t reach the translation service. Local dictionary only for now.",
          );
        }
      })();
    });
  }

  function chooseContext(next: TranslateContext) {
    setContext(next);
    requestId.current += 1;
    setResult(null);
    setResultIsPrevious(false);
    setError(null);
    setCopied(false);
    stopSpeaking();
  }

  async function play(slow: boolean) {
    if (!result?.ok) return;
    const speakText = result.audio.speakText?.trim();
    if (!speakText) {
      setPlayState("unavailable");
      setPlayError("Nothing to play for this result.");
      return;
    }

    setPlayError(null);
    setPlayState("playing");
    stopSpeaking();

    const nativePath = result.audio.nativePath;
    try {
      if (nativePath) {
        await speakVietnamese(speakText, {
          slow,
          nativePath,
          preferNative: true,
        });
        setAudioSourceNote(result.audio.label);
        setPlayState("idle");
        return;
      }

      // Prefer cloud TTS when signed-in / configured; speakVietnamese falls back to Web Speech.
      // Label honestly — we do not claim Southern teacher audio for synthetic paths.
      try {
        await speakVietnamese(speakText, { slow, preferNative: false });
        setAudioSourceNote(
          result.audio.status === "tts_fallback"
            ? result.audio.label
            : "Synthetic or device voice · Southern accent not verified",
        );
        setPlayState("idle");
      } catch {
        setPlayState("unavailable");
        setPlayError(
          "Playback unavailable on this device. Translation is still shown — try Copy, or open again later.",
        );
        setAudioSourceNote("Audio unavailable");
      }
    } catch {
      setPlayState("unavailable");
      setPlayError("Playback failed. We won’t pretend it worked — try again or use Copy.");
      setAudioSourceNote("Audio unavailable");
    }
  }

  async function copyResult() {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(result.translation);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Couldn’t copy — select the text manually.");
    }
  }

  const fromLabel = direction === "en_to_vi" ? "English" : "Vietnamese";
  const toLabel = direction === "en_to_vi" ? "Vietnamese" : "English";

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <div className="flex items-start justify-between gap-3">
        <BrandMark size="lg" href="/" />
        <Link href="/" className="text-sm font-medium text-ink/60 underline">
          Home
        </Link>
      </div>

      <header className="mt-6">
        <p className="quiet-label">ÁMi Lingua</p>
        <h1 className="mt-1 font-display text-3xl text-ink">Quick Translate</h1>
        <p className="mt-1 text-sm text-ink/55">
          Lesson words first · short sentences · EN ↔ VI
        </p>
      </header>

      <section className="ami-card mt-5 px-4 py-4" aria-labelledby={inputId}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-ink" id={inputId}>
            {fromLabel} → {toLabel}
          </p>
          <button
            type="button"
            className="teacher-btn-secondary !px-3 !py-2 text-sm"
            onClick={swap}
            aria-label={`Swap languages. Now ${fromLabel} to ${toLabel}`}
          >
            Swap · {fromLabel.slice(0, 2)} ↔ {toLabel.slice(0, 2)}
          </button>
        </div>

        <label className="sr-only" htmlFor={`${inputId}-box`}>
          Text to translate
        </label>
        <textarea
          id={`${inputId}-box`}
          ref={inputRef}
          value={text}
          maxLength={QT_MAX_CHARS}
          rows={3}
          placeholder={
            direction === "en_to_vi"
              ? "Type or paste English…"
              : "Gõ hoặc dán tiếng Việt…"
          }
          className="mt-3 w-full resize-none rounded-2xl border border-[#e0d0bc] bg-soft/80 px-3 py-3 text-base text-ink outline-none ring-coral/30 placeholder:text-ink/35 focus:ring-2"
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            if (result) setResultIsPrevious(true);
            // Soft direction hint when box was empty / obvious script change — never clears result.
            if (!result && next.trim()) {
              setDirection(guessDirection(next));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              runTranslate();
            }
          }}
        />
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink/45">
          <span>
            {text.length}/{QT_MAX_CHARS}
          </span>
          <span>Enter to translate · Shift+Enter for newline</span>
        </div>

        <fieldset className="mt-3">
          <legend className="text-xs text-ink/50">Who are you talking to?</legend>
          <p className="mt-1 text-xs text-ink/45">
            Family alone is ambiguous. Relationship changes the Vietnamese line.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <ContextChip
              active={context === "neutral"}
              label="Not sure"
              onClick={() => chooseContext("neutral")}
            />
            {(Object.keys(QT_CONTEXT_LABELS) as Array<keyof typeof QT_CONTEXT_LABELS>).map(
              (key) => (
                <ContextChip
                  key={key}
                  active={context === key}
                  label={QT_CONTEXT_LABELS[key].en}
                  onClick={() => chooseContext(key)}
                />
              ),
            )}
          </div>
          {context !== "neutral" && context !== "family" ? (
            <p className="mt-2 text-xs text-ink/50">{QT_CONTEXT_LABELS[context].hint}</p>
          ) : null}
        </fieldset>

        <button
          type="button"
          className="teacher-btn-primary mt-4 w-full"
          disabled={busy}
          onClick={() => runTranslate()}
        >
          {busy ? "Translating…" : "Translate"}
        </button>
      </section>

      {error ? (
        <p className="mt-4 rounded-2xl bg-coral/10 px-4 py-3 text-sm text-ink" role="alert">
          {error}
        </p>
      ) : null}

      {result?.ok ? (
        <section
          className="ami-card mt-4 px-4 py-5"
          aria-live="polite"
          aria-label="Translation result"
        >
          <p className="quiet-label">
            {resultIsPrevious ? "Previous result · " : ""}
            {result.kind === "word" ? "Word" : "Sentence"} ·{" "}
            {result.source === "local" ? "Local lexicon" : "Server assist"}
            {resultIsPrevious ? ` · for “${result.query}”` : ""}
          </p>
          <p
            className="mt-2 font-display text-2xl text-ink"
            lang={result.direction === "en_to_vi" ? "vi" : "en"}
          >
            {result.translation}
          </p>
          {result.kind === "word" && result.meaning && result.meaning !== result.translation ? (
            <p className="mt-1 text-sm text-ink/60">Most common: {result.meaning}</p>
          ) : null}
          {result.example ? (
            <p className="mt-3 text-sm text-ink/65">
              <span className="font-medium text-ink/80">Example · </span>
              <span lang="vi">{result.example.vi}</span>
              <span className="text-ink/40"> — </span>
              <span lang="en">{result.example.en}</span>
            </p>
          ) : result.kind === "word" ? (
            <p className="mt-3 text-xs text-ink/45">No short lesson example for this word yet.</p>
          ) : null}
          {result.contextNote ? (
            <p className="mt-2 text-xs text-ink/50">{result.contextNote}</p>
          ) : null}
          {result.providerNote ? (
            <p className="mt-2 text-xs text-ink/40">{result.providerNote}</p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="teacher-btn-secondary !py-2.5 text-sm"
              disabled={playState === "playing"}
              onClick={() => void play(false)}
            >
              Hear it
            </button>
            <button
              type="button"
              className="teacher-btn-secondary !py-2.5 text-sm"
              disabled={playState === "playing"}
              onClick={() => void play(true)}
            >
              Slow
            </button>
            <button
              type="button"
              className="teacher-btn-secondary !py-2.5 text-sm"
              onClick={() => void copyResult()}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          {audioSourceNote ? (
            <p className="mt-3 text-xs text-ink/50" role="status">
              {audioSourceNote}
            </p>
          ) : null}
          {playError ? (
            <p className="mt-2 text-sm text-coral" role="alert">
              {playError}
            </p>
          ) : null}
        </section>
      ) : (
        <p className="mt-6 text-center text-sm text-ink/45">
          Last result stays here while you edit. Voice input comes in a later version.
        </p>
      )}
    </div>
  );
}

function ContextChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-coral text-paper"
          : "bg-soft text-ink/70 ring-1 ring-[#e0d0bc] hover:bg-paper"
      }`}
    >
      {label}
    </button>
  );
}
