"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AppHeader } from "@/components/nav/AppHeader";
import { HeroArt } from "@/components/ui/HeroArt";
import { Icon } from "@/components/ui/Icon";
import { prefersCalmMotion } from "@/lib/prefs/comfort";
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
import { normalizeTranslateText, type TranslateLang } from "@/lib/quickTranslate/translateText";
import { ensureVocabSaved, findVocabByExpression } from "@/lib/vocab/store";

const MAX_CHARS = 500;
/** A pause shows a phrase the app already knows. Only Translate or Enter asks the translation service. */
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

      const direction = from === "vi" ? "vi_to_en" : "en_to_vi";
      const local = query.length <= QT_MAX_CHARS ? lookupLocal({ text: query, direction, context }) : null;
      if (mode === "auto" && !local?.ok) return;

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

      if (local?.ok) {
        setResult({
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
        });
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

  /** The shown translation no longer matches the text or the listener. */
  function dropResult() {
    requestId.current += 1;
    abortRef.current?.abort();
    lastSent.current = "";
    setBusy(false);
    setResult(null);
    setError(null);
  }

  function changeAddressee(next: TranslateContext) {
    setAddressee(next);
    saveTranslateAddressee(next);
    dropResult();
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
    dropResult();
    setSource(nextSource);
    setTarget(nextTarget);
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
    dropResult();
  }

  function changeTarget(next: TranslateLang) {
    if (next === target) return;
    setTarget(next);
    setSource(next === "vi" ? "en" : "vi");
    dropResult();
  }

  async function pasteText() {
    try {
      const pasted = await navigator.clipboard.readText();
      if (!pasted.trim()) {
        setError("Clipboard is empty.");
        return;
      }
      dropResult();
      setText(pasted.slice(0, MAX_CHARS));
    } catch {
      setError("Couldn’t paste — allow clipboard access, or paste into the box.");
    }
  }

  function clearText() {
    dropResult();
    setText("");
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

  async function playResult(item?: {
    translation: string;
    target: TranslateLang;
    nativePath?: string | null;
    speakText?: string;
  }) {
    const current = item ?? result;
    if (!current) return;
    setPlayNote(null);
    const spoken =
      current.target === "vi" ? current.speakText?.trim() || current.translation : current.translation;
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
    dropResult();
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
    // Keep the saved translation on screen instead of looking it up again.
    const context = item.target === "vi" ? addressee : "neutral";
    holdAutoFor.current = `${item.source}|${item.target}|${context}|${normalizeTranslateText(item.original)}`;
    setError(null);
    inputRef.current?.focus();
  }

  useEffect(() => {
    if (!result) return;
    resultRef.current?.scrollIntoView({ block: "end", behavior: prefersCalmMotion() ? "auto" : "smooth" });
  }, [result]);

  const over = text.length > MAX_CHARS;

  return (
    <div className="studio-shell animate-riseIn">
      <AppHeader title="Translate" intro="Say it naturally, with the right words for the person." />
      <HeroArt scene="translate" size="short" />

      <section className="mt-3 space-y-3" aria-label="Translator input">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <select
            className="field !px-2 !text-[min(1rem,4.3vw)] font-semibold"
            value={source}
            onChange={(event) => changeSource(event.target.value as TranslateLang)}
            aria-label="Source language"
          >
            <option value="vi">Vietnamese</option>
            <option value="en">English</option>
          </select>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-rule bg-paper text-ink hover:bg-soft"
            onClick={swapLanguages}
            aria-label={`Swap languages. Now ${langLabel(source)} to ${langLabel(target)}`}
          >
            <Icon name="swap" size={20} />
          </button>
          <select
            className="field !px-2 !text-[min(1rem,4.3vw)] font-semibold"
            value={target}
            onChange={(event) => changeTarget(event.target.value as TranslateLang)}
            aria-label="Target language"
          >
            <option value="en">English</option>
            <option value="vi">Vietnamese</option>
          </select>
        </div>

        {target === "vi" ? (
          <label className="block text-sm font-semibold text-ink">
            Who are you speaking to?
            <select
              className="field mt-1 font-normal"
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
            <span className="mt-1 block text-xs font-normal text-ink/75">
              {QT_ADDRESSEE_OPTIONS.find((option) => option.id === addressee)?.hint}
            </span>
          </label>
        ) : null}

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label className="text-sm font-semibold text-ink" htmlFor={`${inputId}-box`}>
              Text to translate
            </label>
            <span className={`text-xs ${over ? "text-coral-ink" : "text-ink/75"}`}>
              {text.length}/{MAX_CHARS}
            </span>
          </div>
          <textarea
            id={`${inputId}-box`}
            ref={inputRef}
            value={text}
            maxLength={MAX_CHARS}
            rows={3}
            lang={source === "vi" ? "vi" : "en"}
            enterKeyHint="go"
            placeholder={source === "vi" ? "Gõ hoặc dán tiếng Việt…" : "Type or paste English…"}
            className="field mt-1 resize-none placeholder:text-ink/70"
            onChange={(event) => {
              dropResult();
              setText(event.target.value);
            }}
            onKeyDown={(event) => {
              // Enter also confirms a word in a Vietnamese keyboard, so leave that one alone.
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (!busy) void runTranslate(text, source, target, "manual", addressee);
            }}
            onFocus={() => {
              window.setTimeout(() => {
                translateBtnRef.current?.scrollIntoView({
                  block: "nearest",
                  behavior: prefersCalmMotion() ? "auto" : "smooth",
                });
              }, 250);
            }}
          />
          <div className="mt-1 flex justify-between">
            <button
              type="button"
              className={TOOL}
              onClick={() => void startVoice()}
              disabled={listening}
              aria-label="Microphone"
            >
              <Icon name="mic" size={18} />
              {listening ? "Listening…" : "Mic"}
            </button>
            <button type="button" className={TOOL} onClick={() => void pasteText()}>
              <Icon name="paste" size={18} />
              Paste
            </button>
            <button type="button" className={TOOL} onClick={clearText}>
              <Icon name="close" size={18} />
              Clear
            </button>
          </div>
        </div>

        <button
          ref={translateBtnRef}
          type="button"
          className="teacher-btn-primary w-full"
          disabled={busy}
          onClick={() => void runTranslate(text, source, target, "manual", addressee)}
        >
          <Icon name="translate" size={20} />
          {busy ? "Translating…" : "Translate"}
        </button>
      </section>

      {voiceNote ? (
        <p className="mt-3 text-sm text-ink/75" role="status">
          {voiceNote}
        </p>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink" role="alert">
          <p>{error}</p>
          {retryable ? (
            <button
              type="button"
              className="text-link"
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
          className="ami-card mt-4 scroll-mb-28 px-4 py-4"
          aria-live="polite"
          aria-label="Translation result"
        >
          <p className="quiet-label">
            {langLabel(result.target)}
            {result.provider === "local" ? " · lesson dictionary" : ""}
            {result.cached ? " · saved translation" : ""}
          </p>
          <p className="mt-1 font-display text-xl text-ink" lang={result.target === "vi" ? "vi" : "en"}>
            {result.translation}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              className="teacher-btn-secondary !px-2 !text-sm"
              onClick={() => void playResult()}
              aria-label="Hear: play pronunciation"
            >
              <Icon name="sound" size={18} />
              Hear
            </button>
            <button
              type="button"
              className="teacher-btn-secondary !px-2 !text-sm"
              onClick={() => void copyTranslation()}
            >
              <Icon name={copied ? "check" : "copy"} size={18} />
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="teacher-btn-secondary !px-2 !text-sm"
              onClick={saveVocabulary}
              aria-label="Save word"
            >
              <Icon name="star" size={18} />
              Save
            </button>
          </div>
          {result.contextNote ? <p className="mt-3 text-xs text-ink/75">{result.contextNote}</p> : null}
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
          <h2 className="font-display text-base text-ink">Recent</h2>
          {history.length > 0 ? (
            <button type="button" className="text-link" onClick={() => setHistory(clearTranslateHistory())}>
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
                    {langLabel(item.source)} → {langLabel(item.target)} · {new Date(item.at).toLocaleString()}
                  </p>
                </button>
                <div className="mt-1 flex flex-wrap gap-5">
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => void copyTranslation(item.translation)}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => void playResult({ translation: item.translation, target: item.target })}
                  >
                    Hear
                  </button>
                  <button
                    type="button"
                    className="text-link !text-ink/75"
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

const TOOL =
  "inline-flex items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-medium text-ink/80 hover:bg-soft disabled:opacity-50";
