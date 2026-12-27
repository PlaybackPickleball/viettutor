"use client";

import { useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { ListenControls } from "@/components/ListenControls";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { ToneMarkTrace } from "@/components/tones/ToneMarkTrace";
import { TonePitchGraph } from "@/components/tones/TonePitchGraph";
import { ViDiacriticHelper } from "@/components/vi/ViDiacriticHelper";
import { playAnswerCue } from "@/lib/sfx";
import {
  getToneCard,
  gradeToneChoice,
  pitchPathFor,
  type ToneDialect,
  type ToneQuizQuestion,
} from "@/lib/tones";
import { gradeTypedVi } from "@/lib/vocabulary/mastery/typing";

export type ToneOutcome = "correct" | "wrong" | "ungraded";

type Props = {
  question: ToneQuizQuestion;
  dialect: ToneDialect;
  last: boolean;
  onNext: (outcome: ToneOutcome) => void;
};

/** One tone question of any kind. Give it a `key` so each question starts clean. */
export function ToneQuestion({ question, dialect, last, onNext }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [answer, setAnswer] = useState<{ ok: boolean; text: string } | null>(null);

  const target = getToneCard(question.toneId);
  const graphOptions = question.kind === "match-graph" && question.options?.[0]?.glossEn === "pitch graph";

  function settle(ok: boolean, text: string) {
    setAnswer({ ok, text });
    playAnswerCue(ok ? "correct" : "retry");
  }

  function choose(id: string) {
    if (answer) return;
    setPicked(id);
    const { ok, note } = gradeToneChoice(question, id);
    settle(ok, ok ? (note ?? "Correct.") : `Not quite. ${question.hintEn}`);
  }

  function checkTyped() {
    if (!question.expectedWritten || answer) return;
    const result = gradeTypedVi(typed, question.expectedWritten);
    settle(result.ok, result.ok ? "Correct." : `Not quite. ${question.hintEn}`);
  }

  return (
    <>
      <section className="space-y-4" aria-live="polite">
        <h2 className="font-display text-xl text-ink">{question.promptEn}</h2>

        {question.audioUtterance ? (
          <ListenControls
            text={question.audioUtterance}
            onContinueWithoutAudio={answer ? undefined : () => onNext("ungraded")}
          />
        ) : null}

        {question.kind === "match-graph" && !graphOptions && target ? (
          <TonePitchGraph
            height={120}
            showNaturalPitch={false}
            curves={[{ path: pitchPathFor(target, dialect), color: target.accentStroke }]}
          />
        ) : null}

        {question.kind === "type-form" ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={question.id} className="quiet-label">
                Your answer
              </label>
              <KeyboardSetupLink />
            </div>
            <input
              id={question.id}
              type="text"
              lang="vi"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={typed}
              disabled={Boolean(answer)}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && typed.trim()) checkTyped();
              }}
              className="w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink"
              placeholder="Type with marks…"
            />
            <ViDiacriticHelper disabled={Boolean(answer)} onInsert={(ch) => setTyped((t) => t + ch)} />
          </div>
        ) : null}

        {question.kind === "trace-stamp" && target ? (
          <ToneMarkTrace
            strokePath={target.markStrokePath}
            guideEn={target.strokeGuideEn}
            markLabel={target.nameVi}
          />
        ) : null}

        {question.options ? (
          <div className="grid gap-2">
            {question.options.map((opt) => {
              const card = getToneCard(opt.id);
              const right = answer && opt.id === question.correctOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(answer)}
                  className={`rounded-2xl bg-paper px-4 py-3 text-left ring-1 ${
                    right
                      ? "ring-2 ring-coral-deep"
                      : picked === opt.id
                        ? "ring-2 ring-ink/40"
                        : "ring-[#e8d9c8]"
                  }`}
                  aria-label={
                    graphOptions && !answer ? `Graph ${question.options!.indexOf(opt) + 1}` : undefined
                  }
                  onClick={() => choose(opt.id)}
                >
                  {graphOptions && card ? (
                    <TonePitchGraph
                      height={80}
                      showNaturalPitch={false}
                      curves={[{ path: pitchPathFor(card, dialect), color: card.accentStroke }]}
                    />
                  ) : (
                    <span className="font-hand text-2xl text-ink" lang="vi">
                      {opt.label}
                    </span>
                  )}
                  {answer ? (
                    <span className="mt-0.5 block text-sm text-ink/75">
                      {graphOptions ? `${opt.label} · ${card?.written ?? ""}` : opt.glossEn}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {answer ? (
          <p className="rounded-2xl bg-soft px-4 py-3 text-sm font-medium text-ink" role="status">
            {answer.text}
          </p>
        ) : null}
      </section>

      <LessonAction>
        {question.kind === "type-form" && !answer ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!typed.trim()}
            onClick={checkTyped}
          >
            Check
          </button>
        ) : (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!answer && question.kind !== "trace-stamp"}
            onClick={() => onNext(answer ? (answer.ok ? "correct" : "wrong") : "ungraded")}
          >
            {last ? "Finish" : "Next"}
          </button>
        )}
      </LessonAction>
    </>
  );
}
