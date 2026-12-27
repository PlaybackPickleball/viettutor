"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { LessonLoopRail } from "@/components/phonics/path/LessonLoopRail";
import { PathExerciseView } from "@/components/phonics/path/PathExerciseView";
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
  const unitLabel = unitId === "u2" ? "Unit 2 · Dấu Thanh" : "Unit 1 · Discover";

  if (!ready) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-10 text-ink/75">Loading lesson…</p>
      </div>
    );
  }

  if (locked || !isJourneyUnitUnlocked(unitId)) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-8 font-display text-2xl text-ink">Lesson locked</p>
        <p className="mt-2 text-ink/75">Finish the previous lesson to continue this unit.</p>
        <Link href="/learn" className="teacher-btn-primary mt-6 w-full text-center">
          Back to Learn
        </Link>
      </div>
    );
  }

  function handleResult(ok: boolean) {
    if (!exercise) return;
    gradedRef.current += 1;
    if (ok) correctRef.current += 1;
    // Feed path SRS store so Daily Review / Daily Journey warm-up can resurface skills.
    recordExerciseResult(loadPathProgress(), exercise.skillIds, ok);
  }

  function handleContinue() {
    if (exIndex + 1 >= lesson.exercises.length) {
      markJourneyLessonComplete(lesson.id);
      touchGuidedActivity(browserStore(), lesson.id, 0);
      setFinished(true);
      return;
    }
    const nextIndex = exIndex + 1;
    setExIndex(nextIndex);
    touchGuidedActivity(browserStore(), lesson.id, nextIndex);
  }

  if (finished) {
    const ratio = gradedRef.current === 0 ? 1 : correctRef.current / gradedRef.current;
    const stars = ratio >= 0.85 ? 3 : ratio >= 0.65 ? 2 : 1;
    return (
      <div className="studio-shell scene-wash animate-riseIn">
        <BrandMark />
        <p className="quiet-label mt-6">
          {unitLabel} · Lesson {lesson.order}
        </p>
        <h1 className="mt-1 font-display text-3xl text-ink">Lesson complete</h1>
        <p className="mt-2 text-ink/75">
          {replay
            ? "Replay stamped — completed lessons stay reviewable."
            : "Nice work — unlock the next lesson."}
        </p>
        <p
          className="mt-6 text-center text-3xl tracking-widest text-coral-ink"
          aria-label={`${stars} of 3 stars`}
        >
          {starsText(stars)}
        </p>
        <p className="mt-2 text-center text-sm text-ink/75">
          Stars reflect exercise accuracy — not a pronunciation score. Tone skills enter SRS.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          {next ? (
            <Link href={`/learn/${next.id}`} className="teacher-btn-primary w-full text-center">
              Next: {next.titleEn}
            </Link>
          ) : unitId === "u2" ? (
            <Link href="/danh-van" className="teacher-btn-primary w-full text-center">
              Continue Đánh Vần path
            </Link>
          ) : (
            <Link href="/learn" className="teacher-btn-primary w-full text-center">
              Learn path
            </Link>
          )}
          <Link href="/danh-van/review" className="teacher-btn-secondary w-full text-center">
            Daily Review — spaced revisit
          </Link>
          <Link href="/learn" className="teacher-btn-secondary w-full text-center">
            Learn path
          </Link>
          <Link href="/" className="teacher-btn-secondary w-full text-center">
            Home · Daily Journey
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <BrandMark />
          <p className="quiet-label mt-3">
            {unitLabel} · ~{lesson.durationMin} min
          </p>
          <h1 className="mt-1 font-display text-2xl text-ink">{lesson.titleEn}</h1>
          <p className="text-sm text-ink/75" lang="vi">
            {lesson.titleVi}
          </p>
        </div>
        <Link href="/learn" className="teacher-btn-secondary px-4 py-2 text-sm">
          Path
        </Link>
      </header>

      <p className="mb-3 text-sm text-ink/75">{lesson.summaryEn}</p>
      <LessonLoopRail lesson={lesson} currentIndex={exIndex} />

      {exercise ? (
        <PathExerciseView
          key={exercise.id}
          exercise={exercise}
          index={exIndex}
          total={lesson.exercises.length}
          onResult={handleResult}
          onContinue={handleContinue}
        />
      ) : null}
    </div>
  );
}
