"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { lookupLocal, QT_MAX_CHARS } from "@/lib/quickTranslate";
import {
  loadTranslateAddressee,
  QT_ADDRESSEE_OPTIONS,
  saveTranslateAddressee,
} from "@/lib/quickTranslate/addressee";
import type { TranslateContext } from "@/lib/quickTranslate/types";
import {
  clearTranslateHistory,
  deleteTranslateHistoryItem,
  loadTranslateHistory,
  saveTranslateHistoryItem,
  type TranslateHistoryItem,
} from "@/lib/quickTranslate/history";
import {
  listenForTranslatorSpeech,
  requestTranslatorMic,
  speakTranslatorText,
  stopTranslatorSpeech,
  translatorSpeechAvailable,
} from "@/lib/quickTranslate/speech";
import {
  normalizeTranslateText,
  type TranslateLang,
} from "@/lib/quickTranslate/translateText";
import { ensureVocabSaved, findVocabByExpression } from "@/lib/vocab/store";

const MAX_CHARS = 500;
const AUTO_MS = 800;

type TranslateOk = {
  ok: true;
  original: string;
  translation: string;
  source: TranslateLang;
  target: TranslateLang;
  cached: boolean;
  provider?: string;
  speakText?: string;
  nativePath?: string | null;
  audioLabel?: string;
  contextNote?: string;
};

type TranslateErr = {
  ok: false;
  message?: string;
  retryable?: boolean;
  code?: string;
};

function langLabel(lang: TranslateLang): string {
  return lang === "vi" ? "Vietnamese" : "English";
}

export function QuickTranslateClient({ autofocus = true }: { autofocus?: boolean }) {
  const inputId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const translateBtnRef = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState("");
  const [source, setSource] = useState<TranslateLang>("vi");
  const [target, setTarget] = useState<TranslateLang>("en");
  const [result, setResult] = useState<TranslateOk | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [playNote, setPlayNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [history, setHistory] = useState<TranslateHistoryItem[]>([]);
  const [addressee, setAddressee] = useState<TranslateContext>("neutral");
  const requestId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const lastSent = useRef("");
  const debounceRef = useRef<number | null>(null);
  const listenStop = useRef<(() => void) | null>(null);
  const holdAutoFor = useRef<string | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setHistory(loadTranslateHistory());
    setAddressee(loadTranslateAddressee());
    if (autofocus) inputRef.current?.focus();
    return () => {
      stopTranslatorSpeech();
      listenStop.current?.();
      abortRef.current?.abort();
    };
  }, [autofocus]);

  const runTranslate = useCallback(
    async (
      raw: string,
      from: TranslateLang,
      to: TranslateLang,
      mode: "auto" | "manual",
      listener: TranslateContext,
    ) => {
      const query = normalizeTranslateText(raw);
      if (!query) {
        if (mode === "manual") setError("Type or paste a word or sentence to translate.");
        return;
      }
      if (query.length > MAX_CHARS) {
        setError(`Keep it under ${MAX_CHARS} characters.`);
        setRetryable(false);
        return;
      }
      const context = to === "vi" ? listener : "neutral";
      const stamp = `${from}|${to}|${context}|${query}`;
      if (mode === "auto" && stamp === lastSent.current && result?.translation) return;

      const id = ++requestId.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      lastSent.current = stamp;
      setBusy(true);
      setError(null);
      setRetryable(false);
      setPlayNote(null);
      setCopied(false);
      setSavedNote(null);

      const direction = from === "vi" ? "vi_to_en" : "en_to_vi";
      if (query.length <= QT_MAX_CHARS) {
        const local = lookupLocal({ text: query, direction, context });
        if (local.ok) {
          if (id !== requestId.current) return;
          const hit: TranslateOk = {
            ok: true,
            original: query,
            translation: local.translation,
            source: from,
            target: to,
            cached: false,
            provider: "local",
            speakText: local.audio.speakText,
            nativePath: local.audio.nativePath,
            audioLabel: local.audio.label,
            contextNote: local.contextNote,
          };
          setResult(hit);
          setHistory(
            saveTranslateHistoryItem({
              original: query,
              translation: local.translation,
              source: from,
              target: to,
            }),
          );
          setBusy(false);
          return;
        }
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        if (id !== requestId.current) return;
        setBusy(false);
        setError("No internet connection. Try again when you’re back online.");
        setRetryable(true);
        return;
      }

      try {
        const timer = window.setTimeout(() => controller.abort(), 12_000);
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: query, source: from, target: to, context }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        const data = (await res.json()) as TranslateOk | TranslateErr;
        if (id !== requestId.current) return;
        if (data && "ok" in data && data.ok && data.translation) {
          setResult(data);
          setHistory(
            saveTranslateHistoryItem({
              original: data.original || query,
              translation: data.translation,
              source: data.source || from,
              target: data.target || to,
            }),
          );
          setBusy(false);
          return;
        }
        const err = data as TranslateErr;
        setBusy(false);
        setError(err.message || "Translation unavailable. Please try again.");
        setRetryable(err.retryable === true);
      } catch (caught) {
        if (id !== requestId.current) return;
        setBusy(false);
        const aborted = caught instanceof DOMException && caught.name === "AbortError";
        setError(
          aborted
            ? "Translation timed out. Check your connection and try again."
            : "No internet connection. Try again when you’re back online.",
        );
        setRetryable(true);
      }
    },
    [result?.translation],
  );

  function changeAddressee(next: TranslateContext) {
    setAddressee(next);
    saveTranslateAddressee(next);
    lastSent.current = "";
  }

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const query = normalizeTranslateText(text);
    if (!query) return;
    const context = target === "vi" ? addressee : "neutral";
    const stamp = `${source}|${target}|${context}|${query}`;
    if (holdAutoFor.current === stamp) return;
    holdAutoFor.current = null;
    debounceRef.current = window.setTimeout(() => {
      void runTranslate(query, source, target, "auto", addressee);
    }, AUTO_MS);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [text, source, target, addressee, runTranslate]);

  function swapLanguages() {
    const nextSource = target;
    const nextTarget = source;
    const moved = result?.translation?.trim() ?? "";
    requestId.current += 1;
    abortRef.current?.abort();
    lastSent.current = "";
    setSource(nextSource);
    setTarget(nextTarget);
    setResult(null);
    setError(null);
    setPlayNote(null);
    setCopied(false);
    setSavedNote(null);
    if (moved) {
      const context = nextTarget === "vi" ? addressee : "neutral";
      holdAutoFor.current = `${nextSource}|${nextTarget}|${context}|${normalizeTranslateText(moved)}`;
      setText(moved);
    }
    stopTranslatorSpeech();
  }

  function changeSource(next: TranslateLang) {
    if (next === source) return;
    setSource(next);
    setTarget(next === "vi" ? "en" : "vi");
    lastSent.current = "";
    setResult(null);
  }

  function changeTarget(next: TranslateLang) {
    if (next === target) return;
    setTarget(next);
    setSource(next === "vi" ? "en" : "vi");
    lastSent.current = "";
    setResult(null);
  }

  async function pasteText() {
    try {
      const pasted = await navigator.clipboard.readText();
      if (!pasted.trim()) {
        setError("Clipboard is empty.");
        return;
      }
      setText(pasted.slice(0, MAX_CHARS));
      lastSent.current = "";
    } catch {
      setError("Couldn’t paste — allow clipboard access, or paste into the box.");
    }
  }

  function clearText() {
    requestId.current += 1;
    abortRef.current?.abort();
    lastSent.current = "";
    setText("");
    setResult(null);
    setError(null);
    setBusy(false);
    setPlayNote(null);
    setCopied(false);
    setSavedNote(null);
    stopTranslatorSpeech();
    inputRef.current?.focus();
  }

  async function startVoice() {
    setVoiceNote(null);
    if (!translatorSpeechAvailable()) {
      setVoiceNote("Voice input isn’t supported in this browser. You can still type or paste.");
      return;
    }
    const permission = await requestTranslatorMic();
    if (permission === "denied") {
      setVoiceNote("Microphone permission was denied. You can still type or paste.");
      return;
    }
    if (permission === "unavailable") {
      setVoiceNote("No microphone is available. You can still type or paste.");
      return;
    }
    setListening(true);
    const session = listenForTranslatorSpeech(source);
    listenStop.current = session.stop;
    const heard = await session.done;
    setListening(false);
    listenStop.current = null;
    if (heard.error || !heard.text) {
      setVoiceNote(heard.error || "Didn’t catch that. Try speaking again.");
      return;
    }
    const next = heard.text.slice(0, MAX_CHARS);
    setText(next);
    lastSent.current = "";
    void runTranslate(next, source, target, "manual", addressee);
  }

  async function playResult(item?: { translation: string; target: TranslateLang; nativePath?: string | null; speakText?: string }) {
    const current = item ?? result;
    if (!current) return;
    setPlayNote(null);
    const spoken =
      current.target === "vi"
        ? current.speakText?.trim() || current.translation
        : current.translation;
    const played = await speakTranslatorText(
      spoken,
      current.target,
      current.target === "vi" ? current.nativePath : null,
    );
    if (!played.ok) setPlayNote(played.message);
  }

  async function copyTranslation(value?: string) {
    const translation = value ?? result?.translation;
    if (!translation) return;
    try {
      await navigator.clipboard.writeText(translation);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Couldn’t copy — select the text manually.");
    }
  }

  function saveVocabulary() {
    if (!result) return;
    const vi = result.source === "vi" ? result.original : result.translation;
    const en = result.source === "en" ? result.original : result.translation;
    const existing = findVocabByExpression(vi);
    if (existing) {
      setSavedNote("Already in your vocabulary.");
      return;
    }
    ensureVocabSaved({
      expression: vi,
      meaningEn: en,
      originalSentence: result.original,
      sourceLessonId: "quick-translate",
    });
    setSavedNote("Saved to vocabulary.");
  }

  function reopen(item: TranslateHistoryItem) {
    setSource(item.source);
    setTarget(item.target);
    setText(item.original);
    setResult({
      ok: true,
      original: item.original,
      translation: item.translation,
      source: item.source,
      target: item.target,
      cached: true,
    });
    lastSent.current = `${item.source}|${item.target}|${normalizeTranslateText(item.original)}`;
    setError(null);
    inputRef.current?.focus();
  }

  useEffect(() => {
    if (!result) return;
    resultRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [result]);

  const over = text.length > MAX_CHARS;

  return (
    <div className="studio-shell scene-wash animate-riseIn pb-44">
      <div className="flex items-start justify-between gap-3">
        <BrandMark size="lg" href="/" />
        <Link href="/" className="text-sm font-medium text-ink/75 underline">
          Home
        </Link>
      </div>

      <header className="mt-6">
        <p className="quiet-label">ẤMi Viet</p>
        <h1 className="mt-1 font-display text-3xl text-ink">Quick Translator</h1>
        <p className="mt-1 text-sm text-ink/75">
          Translate Vietnamese and English instantly. Learn new words and communicate with confidence.
        </p>
      </header>

      <section className="ami-card mt-5 px-4 py-4" aria-label="Translator input">
        <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_auto_1fr]">
          <label className="text-xs font-medium text-ink/75">
            From
            <select
              className="mt-1 w-full rounded-2xl border border-[#e0d0bc] bg-soft/80 px-3 py-3 text-base text-ink"
              value={source}
              onChange={(event) => changeSource(event.target.value as TranslateLang)}
              aria-label="Source language"
            >
              <option value="vi">Vietnamese</option>
              <option value="en">English</option>
            </select>
          </label>
          <button
            type="button"
            className="teacher-btn-secondary !min-h-12 !px-3 !py-3 text-sm sm:mb-0.5"
            onClick={swapLanguages}
            aria-label={`Swap languages. Now ${langLabel(source)} to ${langLabel(target)}`}
          >
            Swap
          </button>
          <label className="text-xs font-medium text-ink/75">
            To
            <select
              className="mt-1 w-full rounded-2xl border border-[#e0d0bc] bg-soft/80 px-3 py-3 text-base text-ink"
              value={target}
              onChange={(event) => changeTarget(event.target.value as TranslateLang)}
              aria-label="Target language"
            >
              <option value="en">English</option>
              <option value="vi">Vietnamese</option>
            </select>
          </label>
        </div>

        {target === "vi" ? (
          <label className="mt-3 block text-xs font-medium text-ink/75">
            Who are you speaking to?
            <select
              className="mt-1 w-full rounded-2xl border border-[#e0d0bc] bg-soft/80 px-3 py-3 text-base text-ink"
              value={addressee}
              onChange={(event) => changeAddressee(event.target.value as TranslateContext)}
              aria-label="Who are you speaking to?"
            >
              {QT_ADDRESSEE_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block font-normal text-ink/75">
              {QT_ADDRESSEE_OPTIONS.find((option) => option.id === addressee)?.hint}
            </span>
          </label>
        ) : null}

        <label className="sr-only" htmlFor={`${inputId}-box`}>
          Text to translate
        </label>
        <textarea
          id={`${inputId}-box`}
          ref={inputRef}
          value={text}
          maxLength={MAX_CHARS}
          rows={4}
          lang={source === "vi" ? "vi" : "en"}
          placeholder={source === "vi" ? "Gõ hoặc dán tiếng Việt…" : "Type or paste English…"}
          className="mt-3 w-full resize-none rounded-2xl border border-[#e0d0bc] bg-soft/80 px-3 py-3 text-base text-ink outline-none ring-coral/30 placeholder:text-ink/70 focus:ring-2"
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          onFocus={() => {
            window.setTimeout(() => {
              translateBtnRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }, 250);
          }}
        />
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink/75">
          <span className={over ? "text-coral-ink" : undefined}>
            {text.length}/{MAX_CHARS}
          </span>
          <span>Translates after you pause</span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            className="teacher-btn-secondary !min-h-12 !px-2 !py-3 text-sm"
            onClick={() => void startVoice()}
            disabled={listening}
            aria-label="Microphone"
          >
            {listening ? "Listening…" : "Mic"}
          </button>
          <button
            type="button"
            className="teacher-btn-secondary !min-h-12 !px-2 !py-3 text-sm"
            onClick={() => void pasteText()}
          >
            Paste
          </button>
          <button
            type="button"
            className="teacher-btn-secondary !min-h-12 !px-2 !py-3 text-sm"
            onClick={clearText}
          >
            Clear
          </button>
        </div>

        <button
          ref={translateBtnRef}
          type="button"
          className="teacher-btn-primary mt-3 w-full !min-h-12"
          disabled={busy}
          onClick={() => void runTranslate(text, source, target, "manual", addressee)}
        >
          {busy ? "Translating…" : "Translate"}
        </button>
        {busy ? (
          <p className="mt-2 text-center text-xs text-ink/75" role="status">
            Translating…
          </p>
        ) : null}
      </section>

      {voiceNote ? (
        <p className="mt-3 text-sm text-ink/75" role="status">
          {voiceNote}
        </p>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-2xl bg-coral/10 px-4 py-3 text-sm text-ink" role="alert">
          <p>{error}</p>
          {retryable ? (
            <button
              type="button"
              className="mt-2 text-sm font-medium text-coral-ink underline"
              onClick={() => void runTranslate(text, source, target, "manual", addressee)}
            >
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      {result ? (
        <section
          ref={resultRef}
          className="ami-card mt-4 scroll-mb-40 px-4 py-5"
          aria-live="polite"
          aria-label="Translation result"
        >
          <p className="quiet-label">
            {langLabel(result.target)}
            {result.provider === "local" ? " · lesson dictionary" : ""}
            {result.cached ? " · saved translation" : ""}
          </p>
          <p
            className="mt-2 font-display text-2xl text-ink"
            lang={result.target === "vi" ? "vi" : "en"}
          >
            {result.translation}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 pr-12">
            <button
              type="button"
              className="teacher-btn-secondary !min-h-12 !py-2.5 text-sm"
              onClick={() => void copyTranslation()}
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="teacher-btn-secondary !min-h-12 !py-2.5 text-sm"
              onClick={() => void playResult()}
              aria-label="Play pronunciation"
            >
              Speak
            </button>
            <button
              type="button"
              className="teacher-btn-secondary !min-h-12 !py-2.5 text-sm"
              onClick={saveVocabulary}
            >
              Save word
            </button>
          </div>
          {result.contextNote ? (
            <p className="mt-3 text-xs text-ink/75">{result.contextNote}</p>
          ) : null}
          {result.audioLabel && result.provider === "local" ? (
            <p className="mt-3 text-xs text-ink/75">{result.audioLabel}</p>
          ) : null}
          {playNote ? (
            <p className="mt-2 text-sm text-coral-ink" role="alert">
              {playNote}
            </p>
          ) : null}
          {savedNote ? (
            <p className="mt-2 text-sm text-ink/75" role="status">
              {savedNote}{" "}
              <Link href="/vocab" className="font-medium text-coral-ink underline">
                View vocabulary
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="mt-6" aria-label="Recent translations">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl text-ink">Recent</h2>
          {history.length > 0 ? (
            <button
              type="button"
              className="text-sm font-medium text-coral-ink underline"
              onClick={() => setHistory(clearTranslateHistory())}
            >
              Clear history
            </button>
          ) : null}
        </div>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-ink/75">Your latest translations stay on this device.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {history.map((item) => (
              <li key={item.id} className="ami-card px-3 py-3">
                <button type="button" className="w-full text-left" onClick={() => reopen(item)}>
                  <p className="text-sm text-ink" lang={item.source}>
                    {item.original}
                  </p>
                  <p className="mt-1 text-sm text-ink/75" lang={item.target}>
                    {item.translation}
                  </p>
                  <p className="mt-1 text-xs text-ink/75">
                    {langLabel(item.source)} → {langLabel(item.target)} ·{" "}
                    {new Date(item.at).toLocaleString()}
                  </p>
                </button>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="text-xs font-medium text-coral-ink underline"
                    onClick={() => void copyTranslation(item.translation)}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className="text-xs font-medium text-coral-ink underline"
                    onClick={() =>
                      void playResult({ translation: item.translation, target: item.target })
                    }
                  >
                    Speak
                  </button>
                  <button
                    type="button"
                    className="text-xs font-medium text-ink/75 underline"
                    onClick={() => setHistory(deleteTranslateHistoryItem(item.id))}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
