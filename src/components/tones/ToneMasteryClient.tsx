"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonResult } from "@/components/lesson/LessonResult";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ToneQuestion, type ToneOutcome } from "@/components/tones/ToneQuestion";
import { markJourneyLessonComplete } from "@/lib/journey";
import { fairStars } from "@/lib/learn/stars";
import { forgetTabPage } from "@/lib/nav/memory";
import { loadPathProgress, recordExerciseResult } from "@/lib/phonics/learningPath";
import {
  buildMasteryQuiz,
  getToneCard,
  loadToneProgress,
  recordMasteryTest,
  TONE_MASTERY_THRESHOLD,
  type ToneDialect,
  type ToneQuizQuestion,
} from "@/lib/tones";

const EMPTY_SCORE = { correct: 0, total: 0 };

export function ToneMasteryClient() {
  const [dialect, setDialect] = useState<ToneDialect>("southern");
  const [quiz, setQuiz] = useState<ToneQuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(EMPTY_SCORE);
  const [done, setDone] = useState(false);

  function start() {
    const saved = loadToneProgress().dialect;
    setDialect(saved);
    setQuiz(buildMasteryQuiz(saved));
    setIndex(0);
    setScore(EMPTY_SCORE);
    setDone(false);
  }

  useEffect(start, []);

  function next(question: ToneQuizQuestion, outcome: ToneOutcome) {
    const updated = {
      correct: score.correct + (outcome === "correct" ? 1 : 0),
      total: score.total + (outcome === "ungraded" ? 0 : 1),
    };
    setScore(updated);
    const skill = getToneCard(question.toneId)?.skillId;
    if (outcome === "wrong" && skill) recordExerciseResult(loadPathProgress(), [skill], false);
    if (index + 1 < quiz.length) {
      setIndex(index + 1);
      return;
    }
    setDone(true);
    forgetTabPage("/dau-thanh/mastery");
    if (updated.total === 0) return;
    const passedNow = updated.correct / updated.total >= TONE_MASTERY_THRESHOLD;
    const state = recordMasteryTest(updated.correct, updated.total);
    if (state.masteryTest.passed) {
      markJourneyLessonComplete("u2-l08");
      markJourneyLessonComplete("u2-l10");
    }
    recordExerciseResult(loadPathProgress(), ["tone-six-ma", "listen-discriminate"], passedNow);
  }

  const question = quiz[index];
  const passed = score.total > 0 && score.correct / score.total >= TONE_MASTERY_THRESHOLD;

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref="/dau-thanh"
        backLabel="Tones"
        title={done ? (passed ? "You know your tones" : "Good practice") : "Tone check"}
        titleVi={done ? undefined : "Dấu thanh"}
        art={done ? false : undefined}
        step={done || !question ? undefined : index + 1}
        total={done || !question ? undefined : quiz.length}
      />

      {!done && question ? (
        <ToneQuestion
          key={`${question.id}-${index}`}
          question={question}
          dialect={dialect}
          last={index + 1 >= quiz.length}
          onNext={(outcome) => next(question, outcome)}
        />
      ) : null}
      {!done && !question ? <p className="text-ink/75">Loading…</p> : null}

      {done ? (
        <>
          <LessonResult
            lessonId="u2-l08"
            stars={passed ? fairStars(score.correct / score.total) : null}
            best={passed ? fairStars(loadToneProgress().masteryTest.bestRatio) : null}
          >
            <p className="text-center text-ink/80">
              {score.total === 0
                ? "Nothing was graded this time."
                : `${score.correct} of ${score.total} correct.`}{" "}
              {passed
                ? "Next, use them to read whole words."
                : "Eight in ten completes the check. Your best result is kept."}
            </p>
          </LessonResult>
          <LessonAction>
            {passed ? (
              <Link href="/danh-van" className="teacher-btn-primary w-full text-center">
                Next: Spelling aloud
              </Link>
            ) : (
              <button type="button" className="teacher-btn-primary w-full" onClick={start}>
                Try again
              </button>
            )}
            <Link href="/dau-thanh?chapter=practice" className="text-link">
              Back to tones
            </Link>
          </LessonAction>
        </>
      ) : null}
    </div>
  );
}
