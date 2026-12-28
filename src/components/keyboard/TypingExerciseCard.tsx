"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { QwertyDemo } from "@/components/keyboard/QwertyDemo";
import { speakVietnamese } from "@/lib/audio";
import { RAW_TELEX_HINT, answersMatchVi, isRawTelexAttempt } from "@/lib/keyboard/validate";
import type { TypingExercise } from "@/lib/keyboard/lessons";
import { playAnswerCue } from "@/lib/sfx";

type Props = {
  exercise: TypingExercise;
  indexLabel: string;
  onPassed?: () => void;
  continueLabel?: string;
};

export function TypingExerciseCard({ exercise, indexLabel, onPassed, continueLabel }: Props) {
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [rawTelex, setRawTelex] = useState(false);
  const composing = useRef(false);

  function check() {
    if (composing.current) return;
    if (answersMatchVi(typed, exercise.expected)) {
      setOk(true);
      setRawTelex(false);
      setFeedback("Yes. That is the Vietnamese spelling.");
      playAnswerCue("correct");
      if (!continueLabel) onPassed?.();
      return;
    }
    setOk(false);
    playAnswerCue("retry");
    if (isRawTelexAttempt(typed, exercise.telex, exercise.expected)) {
      setRawTelex(true);
      setFeedback(RAW_TELEX_HINT);
      return;
    }
    setRawTelex(false);
    setFeedback("Not yet. Check the letter and the tone mark, then try again.");
  }

  return (
    <section className="ami-card px-4 py-5">
      <p className="quiet-label">{indexLabel}</p>
      <p className="mt-2 font-hand text-5xl text-ink" lang="vi">
        {exercise.expected}
      </p>
      {exercise.meaning ? <p className="mt-1 text-sm text-ink/75">{exercise.meaning}</p> : null}
      <p className="mt-2 text-sm text-ink/75">
        On a Vietnamese Telex keyboard, this is typed as{" "}
        <span className="font-medium text-ink">{exercise.telex}</span>.
      </p>
      <button
        type="button"
        className="teacher-btn-secondary mt-3 min-h-12"
        onClick={() => void speakVietnamese(exercise.expected)}
      >
        Hear pronunciation
      </button>

      <label className="mt-4 block">
        <span className="quiet-label">Your typing</span>
        <input
          type="text"
          lang="vi"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setFeedback(null);
          }}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={(e) => {
            composing.current = false;
            setTyped(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && !composing.current) check();
          }}
          placeholder="Type here"
          className="mt-2 min-h-12 field font-hand text-3xl"
        />
      </label>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="teacher-btn-secondary min-h-12 w-full sm:flex-1"
          onClick={() => setShowHow((v) => !v)}
        >
          {showHow ? "Hide the keys" : "Show me how"}
        </button>
        <button
          type="button"
          className="teacher-btn-primary min-h-12 w-full whitespace-nowrap sm:flex-1"
          onClick={check}
          disabled={ok}
        >
          Check answer
        </button>
      </div>

      {showHow ? (
        <div className="mt-3">
          <QwertyDemo telex={exercise.telex} result={exercise.expected} />
        </div>
      ) : null}

      {feedback ? (
        <p className={`mt-3 text-sm ${ok ? "font-medium text-ink" : "text-ink/75"}`} role="status">
          {feedback}
        </p>
      ) : null}
      {rawTelex ? (
        <Link
          href="/keyboard?from=/keyboard/telex"
          className="mt-2 inline-flex min-h-12 items-center text-base font-medium text-coral-ink underline-offset-2 hover:underline"
        >
          Open keyboard setup
        </Link>
      ) : null}
      {ok && continueLabel ? (
        <button
          type="button"
          className="teacher-btn-primary mt-3 min-h-12 w-full"
          onClick={() => onPassed?.()}
        >
          {continueLabel}
        </button>
      ) : null}
      {!ok && feedback ? (
        <button
          type="button"
          className="teacher-btn-secondary mt-3 min-h-12 w-full"
          onClick={() => {
            setTyped("");
            setFeedback(null);
            setRawTelex(false);
          }}
        >
          Retry
        </button>
      ) : null}
    </section>
  );
}
