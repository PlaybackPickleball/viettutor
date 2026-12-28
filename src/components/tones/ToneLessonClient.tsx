"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonResult } from "@/components/lesson/LessonResult";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { ToneMarkAnimation } from "@/components/tones/ToneMarkAnimation";
import { ToneMarkTrace } from "@/components/tones/ToneMarkTrace";
import { TonePitchGraph } from "@/components/tones/TonePitchGraph";
import { TonePronunciationPractice } from "@/components/tones/TonePronunciationPractice";
import { ToneQuestion, type ToneOutcome } from "@/components/tones/ToneQuestion";
import { stopSpeaking } from "@/lib/audio";
import { markJourneyLessonComplete } from "@/lib/journey";
import { fairStars } from "@/lib/learn/stars";
import { loadLessonStep, saveLessonStep } from "@/lib/nav/lessonStep";
import { forgetTabPage } from "@/lib/nav/memory";
import { loadPathProgress, recordExerciseResult } from "@/lib/phonics/learningPath";
import { playAnswerCue } from "@/lib/sfx";
import {
  buildToneLessonQuiz,
  getToneCard,
  gradeToneChoice,
  loadToneProgress,
  pitchPathFor,
  recordToneLessonQuiz,
  southernListeningAccepts,
  TONE_CARDS,
  TONE_MASTERY_THRESHOLD,
  type ToneLessonPhase,
  type ToneProgressState,
} from "@/lib/tones";

/** The lesson opens on the overview, then runs these. */
const PHASES: ToneLessonPhase[] = ["view", "listen", "trace", "say", "quiz"];
const PHASE_TITLE: Record<ToneLessonPhase, string> = {
  view: "Meet the tone",
  listen: "Which tone do you hear?",
  trace: "Write the mark",
  say: "Say it",
  quiz: "Quick quiz",
};
const EMPTY_SCORE = { correct: 0, total: 0 };

export function ToneLessonClient({ toneId }: { toneId: string }) {
  const card = getToneCard(toneId);
  const [phase, setPhase] = useState<ToneLessonPhase>("view");
  const [progress, setProgress] = useState<ToneProgressState | null>(null);
  const [heard, setHeard] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [listenOk, setListenOk] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pitchKey, setPitchKey] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [score, setScore] = useState(EMPTY_SCORE);
  const [quizDone, setQuizDone] = useState(false);
  const [spoke, setSpoke] = useState(false);
  const listenRef = useRef<ListenControlsHandle | null>(null);
  const stepKey = `/dau-thanh/${toneId}`;

  useEffect(() => {
    setProgress(loadToneProgress());
    setPhase(PHASES[loadLessonStep(stepKey, PHASES.length)]!);
    return () => stopSpeaking();
  }, [stepKey]);

  const dialect = progress?.dialect ?? "southern";
  const quiz = useMemo(
    () => (card ? buildToneLessonQuiz(card.id, dialect) : []),
    // A retry gets newly shuffled answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [card, dialect, attempt],
  );

  if (!card) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/dau-thanh" backLabel="Tones" title="We couldn’t find that tone" />
      </div>
    );
  }

  const ngang = getToneCard("ngang")!;
  const phaseIndex = PHASES.indexOf(phase);
  const question = quiz[qIndex];
  const regionNote = dialect === "southern" ? card.southernNoteEn : card.northernNoteEn;
  const nextTone = TONE_CARDS[TONE_CARDS.findIndex((c) => c.id === card.id) + 1];

  function goTo(next: ToneLessonPhase) {
    stopSpeaking();
    setFeedback(null);
    setPicked(null);
    setPhase(next);
    saveLessonStep(stepKey, PHASES.indexOf(next));
    window.scrollTo({ top: 0 });
  }

  const goNext = () => goTo(PHASES[Math.min(phaseIndex + 1, PHASES.length - 1)]!);

  function chooseHeard(id: string) {
    setPicked(id);
    const { ok, note } = gradeToneChoice(
      {
        id: "warm",
        kind: "listen-choose",
        promptEn: "",
        toneId: card!.id,
        correctOptionId: card!.id,
        acceptOptionIds: dialect === "southern" ? southernListeningAccepts(card!.id) : [card!.id],
        hintEn: "",
      },
      id,
    );
    setListenOk(ok);
    setFeedback(ok ? (note ?? `Yes, that’s ${card!.nameVi}.`) : "Not quite. Listen again.");
    playAnswerCue(ok ? "correct" : "retry");
  }

  function nextQuestion(outcome: ToneOutcome) {
    const updated = {
      correct: score.correct + (outcome === "correct" ? 1 : 0),
      total: score.total + (outcome === "ungraded" ? 0 : 1),
    };
    setScore(updated);
    if (outcome === "wrong") recordExerciseResult(loadPathProgress(), [card!.skillId], false);
    if (qIndex + 1 < quiz.length) {
      setQIndex(qIndex + 1);
      return;
    }
    setQuizDone(true);
    saveLessonStep(stepKey, 0);
    forgetTabPage(stepKey);
    if (updated.total === 0) return;
    setProgress(recordToneLessonQuiz(card!.id, updated.correct, updated.total));
    markJourneyLessonComplete(card!.journeyLessonId);
    recordExerciseResult(
      loadPathProgress(),
      [card!.skillId, "tone-six-ma", "listen-discriminate"],
      updated.correct / updated.total >= TONE_MASTERY_THRESHOLD,
    );
  }

  function retryQuiz() {
    setAttempt((n) => n + 1);
    setQIndex(0);
    setScore(EMPTY_SCORE);
    setQuizDone(false);
  }

  if (quizDone) {
    const passed = score.total > 0 && score.correct / score.total >= TONE_MASTERY_THRESHOLD;
    return (
      <div className="studio-shell animate-riseIn">
        <LessonHeader
          backHref="/dau-thanh"
          backLabel="Tones"
          title={passed ? `You’ve learned ${card.nameVi}` : "Good practice"}
          art={false}
        />
        <LessonResult
          lessonId={card.journeyLessonId}
          stars={passed ? fairStars(score.correct / score.total) : null}
          best={passed && progress ? fairStars(progress.lessons[card.id]!.bestQuizRatio) : null}
        >
          <p className="text-center text-ink/80">
            {score.total === 0
              ? "Nothing was graded this time."
              : `${score.correct} of ${score.total} correct.`}{" "}
            {passed ? "" : "Eight in ten completes this tone. Your best result is kept."}
          </p>
        </LessonResult>
        <LessonAction>
          {passed ? (
            <Link
              href={nextTone ? `/dau-thanh/${nextTone.id}` : "/dau-thanh/mastery"}
              className="teacher-btn-primary w-full text-center"
            >
              {nextTone ? `Next tone: ${nextTone.nameVi}` : "Next: Tone check"}
            </Link>
          ) : (
            <button type="button" className="teacher-btn-primary w-full" onClick={retryQuiz}>
              Try the quiz again
            </button>
          )}
          <Link href="/dau-thanh?chapter=tones" className="text-link">
            Back to all tones
          </Link>
        </LessonAction>
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref="/dau-thanh"
        backLabel="Tones"
        title={phase === "view" ? `${card.nameVi} · ${card.nameEn} tone` : PHASE_TITLE[phase]}
        step={phaseIndex + 1}
        total={PHASES.length}
      />

      {phase === "view" ? (
        <section className="space-y-4">
          <div className={`rounded-2xl px-4 py-4 ${card.rowClass}`}>
            <div className="flex items-center justify-between gap-3">
              <p className="font-hand text-5xl text-ink" lang="vi">
                {card.written}
              </p>
              <p className="text-right text-sm text-ink/80">{card.meaningEn}</p>
            </div>
            <p className="mt-2 text-sm text-ink/80">{card.teachEn}</p>
            <ListenControls className="mt-3" text={card.utterance} />
          </div>
          <TonePitchGraph
            playKey={pitchKey}
            showNaturalPitch
            curves={[{ path: pitchPathFor(card, dialect), color: card.accentStroke, label: card.nameVi }]}
          />
          <button type="button" className="text-link" onClick={() => setPitchKey((k) => k + 1)}>
            Show the movement again
          </button>
          {card.id !== "ngang" ? (
            <div className="ami-card px-4 py-4">
              <p className="font-medium text-ink">Hear the difference</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[ngang, card].map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-soft px-3 py-2"
                  >
                    <span className="font-hand text-2xl text-ink" lang="vi">
                      {c.written}
                    </span>
                    <ListenControls text={c.utterance} compact />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <p className="text-sm text-ink/75">{regionNote}</p>
        </section>
      ) : null}

      {phase === "listen" ? (
        <section className="space-y-4" aria-live="polite">
          <ListenControls
            ref={listenRef}
            text={card.utterance}
            onListened={() => setHeard(true)}
            onContinueWithoutAudio={goNext}
          />
          <div className="grid grid-cols-2 gap-2">
            {TONE_CARDS.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={!heard || listenOk}
                className="answer px-3 py-3 text-center font-hand text-xl"
                data-answer={picked !== c.id ? undefined : listenOk ? "correct" : "wrong"}
                lang="vi"
                onClick={() => chooseHeard(c.id)}
              >
                {c.nameVi}
              </button>
            ))}
          </div>
          {feedback ? (
            <p className="text-sm font-medium text-ink" role="status">
              {feedback}
            </p>
          ) : null}
        </section>
      ) : null}

      {phase === "trace" ? (
        <section className="space-y-4">
          <ToneMarkAnimation
            strokePath={card.markStrokePath}
            markChar={card.markChar}
            guideEn={card.strokeGuideEn}
            accent={card.accentStroke}
            empty={card.id === "ngang"}
            playKey={pitchKey}
          />
          {card.id !== "ngang" ? (
            <ToneMarkTrace
              strokePath={card.markStrokePath}
              guideEn="Trace over the guide."
              markLabel={card.nameVi}
            />
          ) : null}
        </section>
      ) : null}

      {phase === "say" ? (
        <TonePronunciationPractice
          toneId={card.id}
          dialect={dialect}
          baselineHz={progress?.baselinePitchHz ?? null}
          onTake={() => setSpoke(true)}
        />
      ) : null}

      {phase === "quiz" && question ? (
        <>
          <p className="mb-2 text-sm text-ink/75">
            Question {qIndex + 1} of {quiz.length}
          </p>
          <ToneQuestion
            key={`${question.id}-${attempt}`}
            question={question}
            dialect={dialect}
            last={qIndex + 1 >= quiz.length}
            onNext={nextQuestion}
          />
        </>
      ) : null}

      {phase !== "quiz" ? (
        <LessonAction>
          {phase === "listen" && !heard ? (
            <button
              type="button"
              className="teacher-btn-primary w-full"
              onClick={() => void listenRef.current?.play(false)}
            >
              Listen first
            </button>
          ) : (
            <button
              type="button"
              className={
                phase === "say" && !spoke ? "teacher-btn-secondary w-full" : "teacher-btn-primary w-full"
              }
              disabled={phase === "listen" && !listenOk}
              onClick={goNext}
            >
              {phase === "say" && !spoke ? "Skip speaking" : "Continue"}
            </button>
          )}
        </LessonAction>
      ) : null}
    </div>
  );
}
