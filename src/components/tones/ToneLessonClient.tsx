"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ListenControls } from "@/components/ListenControls";
import { ToneMarkAnimation } from "@/components/tones/ToneMarkAnimation";
import { ToneMarkTrace } from "@/components/tones/ToneMarkTrace";
import { TonePitchGraph } from "@/components/tones/TonePitchGraph";
import { TonePronunciationPractice } from "@/components/tones/TonePronunciationPractice";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { ViDiacriticHelper } from "@/components/vi/ViDiacriticHelper";
import { markJourneyLessonComplete } from "@/lib/journey";
import { recordExerciseResult, loadPathProgress } from "@/lib/phonics/learningPath";
import {
  buildToneLessonQuiz,
  getToneCard,
  gradeToneChoice,
  loadToneProgress,
  pitchPathFor,
  recordToneLessonQuiz,
  TONE_CARDS,
  TONE_MASTERY_THRESHOLD,
  type ToneLessonPhase,
  type ToneQuizQuestion,
} from "@/lib/tones";
import { playAnswerCue } from "@/lib/sfx";
import { gradeTypedVi } from "@/lib/vocabulary/mastery/typing";

const PHASES: ToneLessonPhase[] = ["listen", "view", "trace", "say", "quiz"];
const PHASE_LABEL: Record<ToneLessonPhase, string> = {
  listen: "Listen",
  view: "View",
  trace: "Trace",
  say: "Say",
  quiz: "Quiz",
};

type Surface = "intro" | "practice";
type Props = { toneId: string };

export function ToneLessonClient({ toneId }: Props) {
  const card = getToneCard(toneId);
  const [surface, setSurface] = useState<Surface>("intro");
  const [phase, setPhase] = useState<ToneLessonPhase>("listen");
  const [heard, setHeard] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [listenOk, setListenOk] = useState(false);
  const [pitchKey, setPitchKey] = useState(0);
  const [progress, setProgress] = useState(() =>
    typeof window === "undefined" ? null : loadToneProgress(),
  );
  const dialect = progress?.dialect ?? "southern";
  const ngang = getToneCard("ngang")!;

  const quiz = useMemo(
    () => (card ? buildToneLessonQuiz(card.id, dialect) : []),
    [card, dialect],
  );
  const [qIndex, setQIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [gradedCount, setGradedCount] = useState(0);
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [quizDone, setQuizDone] = useState(false);

  if (!card) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-8 text-ink/75">Unknown tone.</p>
        <Link href="/dau-thanh" className="teacher-btn-secondary mt-4 inline-flex">
          Dấu Thanh
        </Link>
      </div>
    );
  }

  const phaseIdx = PHASES.indexOf(phase);
  const question: ToneQuizQuestion | undefined = quiz[qIndex];
  const markDisplay = card.id === "ngang" ? "—" : card.markChar;

  function goNextPhase() {
    const i = PHASES.indexOf(phase);
    if (i < PHASES.length - 1) setPhase(PHASES[i + 1]!);
  }

  function finishQuiz(nextCorrect: number, nextGraded: number) {
    setQuizDone(true);
    const state = recordToneLessonQuiz(card!.id, nextCorrect, nextGraded);
    setProgress(state);
    markJourneyLessonComplete(card!.journeyLessonId);
    const path = loadPathProgress();
    const ratio = nextGraded === 0 ? 1 : nextCorrect / nextGraded;
    recordExerciseResult(path, [card!.skillId, "tone-six-ma", "listen-discriminate"], ratio >= 0.8);
  }

  function submitChoice(optionId: string) {
    if (!question || feedback) return;
    const { ok, note } = gradeToneChoice(question, optionId);
    const nextCorrect = correctCount + (ok ? 1 : 0);
    const nextGraded = gradedCount + 1;
    setCorrectCount(nextCorrect);
    setGradedCount(nextGraded);
    setFeedback(ok ? note ?? "Correct." : `Not quite. ${question.hintEn}`);
    playAnswerCue(ok ? "correct" : "retry");
    if (!ok) {
      const path = loadPathProgress();
      recordExerciseResult(path, [card!.skillId], false);
    }
  }

  function advanceQuestion() {
    setFeedback(null);
    setTyped("");
    setPicked(null);
    if (qIndex + 1 >= quiz.length) {
      finishQuiz(correctCount, gradedCount);
      return;
    }
    setQIndex((i) => i + 1);
  }

  function submitTyped() {
    if (!question?.expectedWritten || feedback) return;
    const g = gradeTypedVi(typed, question.expectedWritten);
    const nextCorrect = correctCount + (g.ok ? 1 : 0);
    const nextGraded = gradedCount + 1;
    setCorrectCount(nextCorrect);
    setGradedCount(nextGraded);
    setFeedback(g.ok ? "Correct." : g.hint || question.hintEn);
    if (g.ok) {
      playAnswerCue("correct");
    } else if (g.reason === "wrong_base") {
      playAnswerCue("retry");
    }
    if (!g.ok) {
      const path = loadPathProgress();
      recordExerciseResult(path, [card!.skillId], false);
    }
  }

  function stampTrace() {
    setFeedback("Trace stamped — shape practice only.");
  }

  const ratio = gradedCount === 0 ? 0 : correctCount / gradedCount;
  const lessonRec = progress?.lessons[card.id];

  if (surface === "intro") {
    return (
      <div className="studio-shell scene-wash animate-riseIn">
        <header className="mb-4">
          <div className="flex items-center justify-between gap-2">
            <Link href="/dau-thanh" className="text-sm text-ink/75 hover:text-ink">
              ← Vietnamese Tones
            </Link>
            <p className="text-xs font-semibold text-ink/75">{card.order} of 6</p>
          </div>
          <div className="mt-2 flex gap-1.5" aria-hidden>
            {TONE_CARDS.map((c) => (
              <span
                key={c.id}
                className={`h-1.5 flex-1 rounded-full ${
                  c.order <= card.order ? "bg-coral" : "bg-ink/10"
                }`}
              />
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2">
            <h1 className="font-display text-2xl text-ink sm:text-3xl">
              <span className="capitalize text-coral-ink">{card.nameVi}</span>
              <span className="text-ink/75">
                {" "}
                ({markDisplay}) – {card.nameEn.charAt(0).toUpperCase() + card.nameEn.slice(1)} Tone
              </span>
            </h1>
            <ListenControls text={card.utterance} compact />
          </div>
        </header>

        <section className={`mb-3 flex flex-col gap-3 rounded-2xl px-4 py-4 ${card.rowClass}`}>
          <div>
            <p className="font-hand text-5xl text-ink" lang="vi">
              {card.written}
            </p>
            <p className="mt-1 text-sm text-ink/75">{card.meaningEn}</p>
            <p className="mt-2 text-sm text-ink/75">{card.teachEn}</p>
          </div>
          <TonePitchGraph
            playKey={pitchKey}
            showNaturalPitch
            curves={[
              {
                path: pitchPathFor(card, dialect),
                color: card.accentStroke,
                label: card.nameVi,
              },
            ]}
          />
          <button
            type="button"
            className="self-start text-xs font-semibold text-coral-ink"
            onClick={() => setPitchKey((k) => k + 1)}
          >
            Replay contour
          </button>
        </section>

        <div className="mb-3">
          <ToneMarkAnimation
            strokePath={card.markStrokePath}
            markChar={card.markChar}
            guideEn={card.strokeGuideEn}
            accent={card.accentStroke}
            empty={card.id === "ngang"}
            playKey={pitchKey}
          />
        </div>

        <section className="ami-card mb-3 px-4 py-4">
          <p className="quiet-label">Hear the difference</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-soft/80 px-3 py-3">
              <span className="text-sm font-semibold text-ink" lang="vi">
                {ngang.written}{" "}
                <span className="font-normal text-ink/75">({ngang.meaningEn.split(" ")[0]})</span>
              </span>
              <ListenControls text={ngang.utterance} compact />
            </div>
            <div
              className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-3 ring-2 ring-coral ${card.rowClass}`}
            >
              <span className="text-sm font-semibold text-ink" lang="vi">
                {card.written}{" "}
                <span className="font-normal text-ink/75">
                  ({card.meaningEn.split(/[·(]/)[0]?.trim()})
                </span>
              </span>
              <ListenControls text={card.utterance} compact />
            </div>
          </div>
        </section>

        <section className="ami-card mb-4 px-4 py-4">
          <p className="quiet-label">Practice this tone</p>
          <div className="mt-3 space-y-2">
            {(
              [
                ["say", "Say it (Pronunciation)"],
                ["trace", "Trace it (Writing)"],
                ["listen", "Listen & Choose (Recognition)"],
              ] as const
            ).map(([target, label]) => (
              <button
                key={target}
                type="button"
                className="flex w-full items-center gap-3 rounded-2xl bg-soft/70 px-4 py-3 text-left text-sm font-semibold text-ink transition hover:bg-coral/10"
                onClick={() => {
                  setPhase(target);
                  setSurface("practice");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink/75">
            {dialect === "southern" ? card.southernNoteEn : card.northernNoteEn}
          </p>
        </section>

        <button
          type="button"
          className="teacher-btn-primary w-full"
          onClick={() => {
            setPhase("listen");
            setSurface("practice");
          }}
        >
          Practice This Tone →
        </button>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <BrandMark />
          <p className="quiet-label mt-3">
            Dấu Thanh · {card.nameVi} · Tone {card.order} / 6
          </p>
          <h1 className="mt-1 font-display text-3xl text-ink">
            {card.nameVi}
            <span className="text-xl font-sans font-normal text-ink/75"> · {card.nameEn}</span>
          </h1>
          <p className="mt-1 font-hand text-4xl text-coral-ink" lang="vi">
            {card.written}
          </p>
          <p className="text-sm text-ink/75">{card.meaningEn}</p>
        </div>
        <button
          type="button"
          className="teacher-btn-secondary px-3 py-2 text-sm"
          onClick={() => setSurface("intro")}
        >
          Overview
        </button>
      </header>

      <ol className="mb-4 flex flex-wrap gap-1.5" aria-label="Lesson phases">
        {PHASES.map((p, i) => (
          <li key={p}>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                p === phase
                  ? "bg-coral-deep text-white"
                  : i < phaseIdx
                    ? "bg-coral/15 text-coral-ink"
                    : "bg-ink/8 text-ink/75"
              }`}
            >
              {PHASE_LABEL[p]}
            </span>
            {i < PHASES.length - 1 ? <span className="mx-1 text-ink/75">→</span> : null}
          </li>
        ))}
      </ol>

      {phase === "listen" ? (
        <section className="space-y-4">
          <p className="text-sm text-ink/75">
            Play native audio (Southern default). Identify the tone before peeking at the mark.
          </p>
          <ListenControls text={card.utterance} onListened={() => setHeard(true)} />
          <div className="grid grid-cols-2 gap-2">
            {(["ngang", "sac", "huyen", "hoi", "nga", "nang"] as const).map((id) => {
              const c = getToneCard(id)!;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!heard || listenOk}
                  className={`ami-card px-3 py-3 text-center ${
                    picked === id ? "ring-2 ring-coral" : ""
                  }`}
                  onClick={() => {
                    setPicked(id);
                    const { ok, note } = gradeToneChoice(
                      {
                        id: "warm",
                        kind: "listen-choose",
                        promptEn: "",
                        toneId: card.id,
                        correctOptionId: card.id,
                        acceptOptionIds:
                          dialect === "southern" && (card.id === "hoi" || card.id === "nga")
                            ? ["hoi", "nga"]
                            : [card.id],
                        hintEn: "",
                      },
                      id,
                    );
                    setListenOk(ok);
                    setFeedback(
                      ok
                        ? note ?? `Yes — ${c.nameVi}.`
                        : `That was ${card.nameVi}. Keep listening.`,
                    );
                    playAnswerCue(ok ? "correct" : "retry");
                  }}
                >
                  <span className="font-hand text-xl" lang="vi">
                    {c.nameVi}
                  </span>
                </button>
              );
            })}
          </div>
          {feedback ? <p className="text-sm text-ink/75">{feedback}</p> : null}
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!listenOk}
            onClick={() => {
              setFeedback(null);
              goNextPhase();
            }}
          >
            Continue
          </button>
        </section>
      ) : null}

      {phase === "view" ? (
        <section className="space-y-4">
          <div className="ami-card px-4 py-5 text-center">
            <p className="quiet-label">Mark · name · meaning</p>
            <p className="mt-2 font-hand text-6xl text-ink" lang="vi">
              {card.written}
            </p>
            <p className="mt-2 font-display text-2xl text-ink">
              {card.nameVi}
              <span className="text-base font-sans text-ink/75"> · {card.markNameEn}</span>
            </p>
            <p className="mt-1 text-sm text-ink/75">{card.meaningEn}</p>
            <p className="mt-3 text-3xl text-coral-ink" aria-hidden>
              {markDisplay}
            </p>
          </div>
          <TonePitchGraph
            playKey={pitchKey}
            showNaturalPitch
            curves={[
              {
                path: pitchPathFor(card, dialect),
                color: card.accentStroke,
                label: card.contourHintEn,
              },
            ]}
          />
          <button
            type="button"
            className="teacher-btn-secondary w-full text-sm"
            onClick={() => setPitchKey((k) => k + 1)}
          >
            Replay contour animation
          </button>
          <p className="text-xs text-ink/75">
            {dialect === "southern" ? card.southernNoteEn : card.northernNoteEn}
          </p>
          <button type="button" className="teacher-btn-primary w-full" onClick={goNextPhase}>
            Continue to trace
          </button>
        </section>
      ) : null}

      {phase === "trace" ? (
        <section className="space-y-4">
          <ToneMarkTrace
            strokePath={card.markStrokePath}
            guideEn={card.strokeGuideEn}
            markLabel={card.nameVi}
            onStamped={() => {
              stampTrace();
              goNextPhase();
            }}
          />
        </section>
      ) : null}

      {phase === "say" ? (
        <section className="space-y-4">
          <TonePronunciationPractice
            toneId={card.id}
            dialect={dialect}
            baselineHz={progress?.baselinePitchHz ?? null}
            onSkipSpeaking={goNextPhase}
          />
          <button type="button" className="teacher-btn-primary w-full" onClick={goNextPhase}>
            Continue to quiz
          </button>
        </section>
      ) : null}

      {phase === "quiz" && !quizDone && question ? (
        <section className="space-y-4">
          <p className="quiet-label">
            Mini-quiz · {qIndex + 1} / {quiz.length} · need{" "}
            {Math.round(TONE_MASTERY_THRESHOLD * 100)}% for mastery · retries OK
          </p>
          <p className="font-display text-xl text-ink">{question.promptEn}</p>

          {question.audioUtterance ? (
            <ListenControls text={question.audioUtterance} onListened={() => undefined} />
          ) : null}

          {question.kind === "type-form" ? (
            <div className="space-y-2">
              <div className="flex justify-end">
                <KeyboardSetupLink />
              </div>
              <input
                type="text"
                lang="vi"
                value={typed}
                disabled={Boolean(feedback)}
                onChange={(e) => setTyped(e.target.value)}
                className="w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink"
                placeholder="Type with diacritics…"
              />
              <ViDiacriticHelper
                disabled={Boolean(feedback)}
                onInsert={(ch) => setTyped((t) => t + ch)}
              />
              {!feedback ? (
                <button
                  type="button"
                  className="teacher-btn-primary w-full"
                  disabled={!typed.trim()}
                  onClick={submitTyped}
                >
                  Check
                </button>
              ) : null}
            </div>
          ) : null}

          {question.kind === "trace-stamp" ? (
            <ToneMarkTrace
              strokePath={card.markStrokePath}
              guideEn={question.hintEn}
              markLabel={card.nameVi}
              onStamped={() => {
                setFeedback("Practice stamped.");
              }}
            />
          ) : null}

          {question.kind === "match-graph" && question.options ? (
            <div className="grid grid-cols-1 gap-2">
              {question.options.map((opt) => {
                const oc = getToneCard(opt.id)!;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(feedback)}
                    className={`rounded-2xl px-3 py-2 text-left ${oc.rowClass}`}
                    onClick={() => {
                      setPicked(opt.id);
                      submitChoice(opt.id);
                    }}
                  >
                    <TonePitchGraph
                      height={80}
                      showNaturalPitch={false}
                      curves={[
                        {
                          path: pitchPathFor(oc, dialect),
                          color: oc.accentStroke,
                        },
                      ]}
                    />
                    <span className="text-xs text-ink/75">{oc.nameVi}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {(question.kind === "listen-choose" || question.kind === "select-mark") &&
          question.options ? (
            <div className="grid grid-cols-1 gap-2">
              {question.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(feedback)}
                  className="ami-card px-4 py-3 text-left"
                  onClick={() => {
                    setPicked(opt.id);
                    submitChoice(opt.id);
                  }}
                >
                  <span className="font-hand text-2xl" lang="vi">
                    {opt.label}
                  </span>
                  {opt.glossEn ? (
                    <span className="mt-0.5 block text-xs text-ink/75">{opt.glossEn}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}

          {feedback ? (
            <>
              <p className="text-sm text-ink/75">{feedback}</p>
              <button type="button" className="teacher-btn-primary w-full" onClick={advanceQuestion}>
                {qIndex + 1 >= quiz.length ? "Finish" : "Next"}
              </button>
            </>
          ) : null}
        </section>
      ) : null}

      {phase === "quiz" && quizDone ? (
        <section className="ami-card space-y-3 px-4 py-6 text-center">
          <p className="quiet-label">Lesson result</p>
          <p className="font-display text-3xl text-ink">
            {Math.round(ratio * 100)}%
            {ratio >= TONE_MASTERY_THRESHOLD ? " · Mastered" : " · Keep practicing"}
          </p>
          <p className="text-sm text-ink/75">
            Best so far: {Math.round((lessonRec?.bestQuizRatio ?? ratio) * 100)}%. Retries never
            lower your best — no penalty.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link href="/dau-thanh" className="teacher-btn-primary w-full text-center">
              Tone hub
            </Link>
            <button
              type="button"
              className="teacher-btn-secondary w-full"
              onClick={() => {
                setQuizDone(false);
                setQIndex(0);
                setCorrectCount(0);
                setGradedCount(0);
                setFeedback(null);
                setPhase("quiz");
              }}
            >
              Retry quiz
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
