"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StampEarned } from "@/components/learn/StampEarned";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader, minutesLeft } from "@/components/lesson/LessonHeader";
import {
  PathExerciseView,
  hearsBeforeReading,
  type ExerciseOutcome,
} from "@/components/phonics/path/PathExerciseView";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import {
  journeyUnitIdFromWorld,
  isJourneyUnitUnlocked,
  journeyLessonStatus,
  loadJourneyProgress,
  markJourneyLessonComplete,
  nextJourneyEngineLesson,
} from "@/lib/journey";
import { browserStore } from "@/lib/experience/store";
import { forgetTabPage } from "@/lib/nav/memory";
import { loadResume, touchGuidedActivity } from "@/lib/experience/resume";
import { loadPathProgress, recordExerciseResult, starsText } from "@/lib/phonics/learningPath";
import type { LearningLesson } from "@/lib/phonics/learningPath/types";

/** Reusable journey lesson player — same exercise UI as Đánh Vần path. */
export function JourneyLessonClient({ lesson }: { lesson: LearningLesson }) {
  const unitId = journeyUnitIdFromWorld(lesson.worldId);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [exIndex, setExIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [replay, setReplay] = useState(false);
  const correctRef = useRef(0);
  const gradedRef = useRef(0);

  usePracticeClock(true);

  useEffect(() => {
    const journey = loadJourneyProgress();
    const status = journeyLessonStatus(
      {
        id: lesson.id,
        unitId,
        order: lesson.order,
        titleEn: lesson.titleEn,
        durationMin: lesson.durationMin,
        kind: "live",
        href: `/learn/${lesson.id}`,
        engine: true,
      },
      journey,
    );
    setLocked(status === "locked");
    setReplay(status === "completed");
    const resume = loadResume(browserStore());
    const saved =
      resume.guided?.lessonId === lesson.id &&
      typeof resume.guided.exerciseIndex === "number" &&
      resume.guided.exerciseIndex > 0 &&
      resume.guided.exerciseIndex < lesson.exercises.length &&
      status !== "completed"
        ? resume.guided.exerciseIndex
        : 0;
    setExIndex(saved);
    setFinished(false);
    correctRef.current = 0;
    gradedRef.current = 0;
    touchGuidedActivity(browserStore(), lesson.id, saved);
    setReady(true);
  }, [lesson.id, lesson.order, lesson.titleEn, lesson.durationMin, lesson.exercises.length, unitId]);

  const next = nextJourneyEngineLesson(lesson.id);
  const exercise = lesson.exercises[exIndex];

  if (!ready) {
    return (
      <div className="studio-shell scene-wash">
        <p className="mt-10 text-ink/75">Loading lesson…</p>
      </div>
    );
  }

  if (locked || !isJourneyUnitUnlocked(unitId)) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader backHref="/learn" backLabel="Learn" title="This lesson opens later" />
        <p className="text-ink/80">Finish the lesson before it first.</p>
        <Link href="/learn" className="teacher-btn-primary mt-6 w-full text-center">
          Back to Learn
        </Link>
      </div>
    );
  }

  function handleResult(outcome: ExerciseOutcome) {
    if (!exercise || outcome === "ungraded") return;
    gradedRef.current += 1;
    if (outcome === "correct") correctRef.current += 1;
    // Feed the shared review schedule so Daily Review can bring the skill back.
    recordExerciseResult(loadPathProgress(), exercise.skillIds, outcome === "correct");
  }

  function handleContinue() {
    if (exIndex + 1 >= lesson.exercises.length) {
      markJourneyLessonComplete(lesson.id);
      touchGuidedActivity(browserStore(), lesson.id, 0);
      forgetTabPage(`/learn/${lesson.id}`);
      setFinished(true);
      return;
    }
    const nextIndex = exIndex + 1;
    setExIndex(nextIndex);
    touchGuidedActivity(browserStore(), lesson.id, nextIndex);
  }

  if (finished) {
    const graded = gradedRef.current;
    const ratio = graded === 0 ? 0 : correctRef.current / graded;
    const stars = ratio >= 0.85 ? 3 : ratio >= 0.65 ? 2 : 1;
    return (
      <div className="studio-shell scene-wash animate-riseIn">
        <LessonHeader backHref="/learn" backLabel="Learn" title="Lesson complete" />
        <p className="text-ink/80">
          {replay ? `You finished “${lesson.titleEn}” again.` : `You finished “${lesson.titleEn}”.`}
        </p>
        {graded > 0 ? (
          <>
            <p
              className="mt-6 text-center text-3xl tracking-widest text-coral-ink"
              aria-label={`${stars} of 3 stars`}
            >
              {starsText(stars)}
            </p>
            <p className="mt-2 text-center text-sm text-ink/75">
              Stars come from your answers, not from your speaking.
            </p>
          </>
        ) : null}
        <StampEarned />
        <LessonAction>
          <Link
            href={next ? `/learn/${next.id}` : unitId === "u2" ? "/danh-van" : "/learn"}
            className="teacher-btn-primary w-full text-center"
          >
            {next ? `Next: ${next.titleEn}` : unitId === "u2" ? "Next: Spelling aloud" : "Back to Learn"}
          </Link>
        </LessonAction>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash">
      <LessonHeader
        backHref="/learn"
        backLabel="Learn"
        // The lesson title can name the sound being tested.
        title={exercise && hearsBeforeReading(exercise) ? "Listening check" : lesson.titleEn}
        titleVi={
          lesson.titleVi === lesson.titleEn || (exercise && hearsBeforeReading(exercise))
            ? undefined
            : lesson.titleVi
        }
        step={exIndex + 1}
        total={lesson.exercises.length}
        minutesLeft={minutesLeft(lesson.durationMin, exIndex, lesson.exercises.length)}
      />

      {exercise ? (
        <PathExerciseView
          key={exercise.id}
          exercise={exercise}
          onResult={handleResult}
          onContinue={handleContinue}
        />
      ) : null}
    </div>
  );
}
