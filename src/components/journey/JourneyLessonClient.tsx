"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonResult } from "@/components/lesson/LessonResult";
import { withReplay } from "@/components/lesson/withReplay";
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
import { finishLessonScore, markFirstAnswer, startLessonScore, type LessonScore } from "@/lib/learn/stars";
import { forgetTabPage } from "@/lib/nav/memory";
import { loadResume, touchGuidedActivity } from "@/lib/experience/resume";
import { loadPathProgress, recordExerciseResult } from "@/lib/phonics/learningPath";
import type { LearningLesson } from "@/lib/phonics/learningPath/types";

function JourneyLesson({ lesson, onReplay }: { lesson: LearningLesson; onReplay: () => void }) {
  const unitId = journeyUnitIdFromWorld(lesson.worldId);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [exIndex, setExIndex] = useState(0);
  const [score, setScore] = useState<LessonScore | null>(null);
  const [replay, setReplay] = useState(false);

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
    setScore(null);
    startLessonScore(lesson.id, saved > 0);
    touchGuidedActivity(browserStore(), lesson.id, saved);
    setReady(true);
  }, [lesson.id, lesson.order, lesson.titleEn, lesson.durationMin, lesson.exercises.length, unitId]);

  const next = nextJourneyEngineLesson(lesson.id);
  const exercise = lesson.exercises[exIndex];

  if (!ready) {
    return (
      <div className="studio-shell">
        <p className="mt-10 text-ink/75">Loading lesson…</p>
      </div>
    );
  }

  if (locked || !isJourneyUnitUnlocked(unitId)) {
    return (
      <div className="studio-shell">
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
    markFirstAnswer(lesson.id, exercise.id, outcome === "correct");
    if (outcome === "revealed") return;
    // Feed the shared review schedule so Daily Review can bring the skill back.
    recordExerciseResult(loadPathProgress(), exercise.skillIds, outcome === "correct");
  }

  function handleContinue() {
    if (exIndex + 1 >= lesson.exercises.length) {
      markJourneyLessonComplete(lesson.id);
      touchGuidedActivity(browserStore(), lesson.id, 0);
      forgetTabPage(`/learn/${lesson.id}`);
      setScore(finishLessonScore(lesson.id));
      return;
    }
    const nextIndex = exIndex + 1;
    setExIndex(nextIndex);
    touchGuidedActivity(browserStore(), lesson.id, nextIndex);
  }

  if (score) {
    return (
      <div className="studio-shell animate-riseIn">
        <LessonHeader backHref="/learn" backLabel="Learn" title="Lesson complete" art={false} />
        <LessonResult lessonId={lesson.id} {...score}>
          <p className="text-center text-ink/80">
            {replay ? `You finished “${lesson.titleEn}” again.` : `You finished “${lesson.titleEn}”.`}
          </p>
        </LessonResult>
        <LessonAction>
          <Link
            href={next ? `/learn/${next.id}` : unitId === "u2" ? "/danh-van" : "/learn"}
            className="teacher-btn-primary w-full text-center"
          >
            {next ? `Next: ${next.titleEn}` : unitId === "u2" ? "Next: Spelling aloud" : "Back to Learn"}
          </Link>
          <button type="button" className="text-link" onClick={onReplay}>
            Play again
          </button>
        </LessonAction>
      </div>
    );
  }

  return (
    <div className="studio-shell">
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

/** Reusable journey lesson player. It shares the exercise screens with the Đánh Vần path. */
export const JourneyLessonClient = withReplay(JourneyLesson);
