"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { LessonLoopRail } from "@/components/phonics/path/LessonLoopRail";
import { PathExerciseView } from "@/components/phonics/path/PathExerciseView";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { browserStore } from "@/lib/experience/store";
import { loadResume, touchDanhVanActivity } from "@/lib/experience/resume";
import {
  completePathLesson,
  getNextPathLesson,
  getWorld,
  isPathLessonComplete,
  isPathLessonUnlocked,
  loadPathProgress,
  recordExerciseResult,
  starsText,
  type LearningLesson,
  type PathProgressState,
  XP_PER_LESSON,
  XP_REVIEW_BONUS,
} from "@/lib/phonics/learningPath";

export function PathLessonClient({ lesson }: { lesson: LearningLesson }) {
  const [progress, setProgress] = useState<PathProgressState | null>(null);
  const [exIndex, setExIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [praise, setPraise] = useState<string | null>(null);
  const [stars, setStars] = useState(0);
  const [gotReviewBonus, setGotReviewBonus] = useState(false);
  const [xpAwarded, setXpAwarded] = useState(0);
  const [wasReplay, setWasReplay] = useState(false);

  const correctRef = useRef(0);
  const gradedRef = useRef(0);
  const reviewBonusRef = useRef(false);

  usePracticeClock(true);

  useEffect(() => {
    const path = loadPathProgress();
    setProgress(path);
    const resume = loadResume(browserStore());
    const saved =
      resume.danhVan?.lessonId === lesson.id &&
      typeof resume.danhVan.exerciseIndex === "number" &&
      resume.danhVan.exerciseIndex > 0 &&
      resume.danhVan.exerciseIndex < lesson.exercises.length &&
      !isPathLessonComplete(path, lesson.id)
        ? resume.danhVan.exerciseIndex
        : 0;
    setExIndex(saved);
    setFinished(false);
    setPraise(null);
    setStars(0);
    setGotReviewBonus(false);
    setXpAwarded(0);
    setWasReplay(false);
    correctRef.current = 0;
    gradedRef.current = 0;
    reviewBonusRef.current = false;
    touchDanhVanActivity(browserStore(), lesson.id, saved);
  }, [lesson.id, lesson.exercises.length]);

  const world = getWorld(lesson.worldId);
  const next = getNextPathLesson(lesson.id);
  const exercise = lesson.exercises[exIndex];
  const blindCheck =
    exercise?.stepRole === "recognize" ||
    exercise?.stepRole === "recall" ||
    exercise?.type === "listen-choose" ||
    exercise?.type === "listen-type";
  const unlocked = progress ? isPathLessonUnlocked(progress, lesson.id) : lesson.order <= 1;

  if (!progress) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-10 text-ink/75">Loading lesson…</p>
      </div>
    );
  }

  if (!lesson.playable) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-8 font-display text-2xl text-ink">Coming later</p>
        <p className="mt-2 text-ink/75">
          This world is outlined in the curriculum but not playable in the MVP yet.
        </p>
        <Link href="/danh-van" className="teacher-btn-primary mt-6 w-full text-center">
          Back to path
        </Link>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-8 font-display text-2xl text-ink">Lesson locked</p>
        <p className="mt-2 text-ink/75">Finish the previous lesson to continue this path.</p>
        <Link href="/danh-van" className="teacher-btn-primary mt-6 w-full text-center">
          Back to path
        </Link>
      </div>
    );
  }

  function handleResult(ok: boolean) {
    if (!exercise) return;
    gradedRef.current += 1;
    if (ok) {
      correctRef.current += 1;
      if (exercise.reviewBonus) {
        reviewBonusRef.current = true;
        setGotReviewBonus(true);
      }
    }
    setProgress(recordExerciseResult(loadPathProgress(), exercise.skillIds, ok));
  }

  function handleContinue() {
    if (exIndex + 1 >= lesson.exercises.length) {
      const before = loadPathProgress();
      const replay = Boolean(before.lessons[lesson.id]?.completed);
      const once = completePathLesson(
        before,
        lesson.id,
        correctRef.current,
        gradedRef.current,
        reviewBonusRef.current,
      );
      const gain = once.xp - before.xp;
      setProgress(once);
      setXpAwarded(gain);
      setWasReplay(replay);
      const earned = once.lessons[lesson.id]?.stars ?? 1;
      setStars(earned);
      setPraise(praiseFor(earned, once.xp, gain, replay));
      setFinished(true);
      // Point resume at this completed lesson so Home offers the next available on Đánh Vần.
      touchDanhVanActivity(browserStore(), lesson.id, 0);
      return;
    }
    const nextIndex = exIndex + 1;
    setExIndex(nextIndex);
    touchDanhVanActivity(browserStore(), lesson.id, nextIndex);
  }

  if (finished) {
    return (
      <div className="studio-shell scene-wash animate-riseIn">
        <BrandMark />
        <p className="quiet-label mt-6">
          {world?.titleEn ?? "Đánh Vần"} · Lesson {lesson.order}
        </p>
        <h1 className="mt-1 font-display text-3xl text-ink">Lesson complete</h1>
        <p className="mt-2 text-ink/75">{praise}</p>
        <p
          className="mt-6 text-center text-3xl tracking-widest text-coral-ink"
          aria-label={`${stars} of 3 stars`}
        >
          {starsText(stars)}
        </p>
        <p className="mt-2 text-center text-sm text-ink/75">
          {xpAwarded > 0
            ? `+${xpAwarded}${gotReviewBonus && xpAwarded > XP_PER_LESSON ? ` (incl. +${XP_REVIEW_BONUS} review)` : ""} XP · teacher-paced`
            : wasReplay
              ? "Replay — no extra XP (stars can still improve)"
              : `+${XP_PER_LESSON} XP · teacher-paced`}
        </p>
        <div className="mt-8 flex flex-col gap-3">
          {next?.playable ? (
            <Link
              href={`/danh-van/path/${next.id}`}
              className="teacher-btn-primary w-full text-center"
            >
              Next: {next.titleEn}
            </Link>
          ) : null}
          <Link href="/danh-van/review" className="teacher-btn-secondary w-full text-center">
            Daily Review — spaced revisit
          </Link>
          <Link href="/danh-van" className="teacher-btn-secondary w-full text-center">
            Path map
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
            {blindCheck
              ? `Listening check · ${exIndex + 1} of ${lesson.exercises.length}`
              : `${world?.titleEn} · ~${lesson.durationMin} min`}
          </p>
          <h1 className="mt-1 font-display text-2xl text-ink">
            {blindCheck ? "Listening check" : lesson.titleEn}
          </h1>
          {blindCheck ? null : (
            <p className="text-sm text-ink/75" lang="vi">
              {lesson.titleVi}
            </p>
          )}
        </div>
        <Link href="/danh-van" className="teacher-btn-secondary px-4 py-2 text-sm">
          Map
        </Link>
      </header>

      {blindCheck ? null : <p className="mb-3 text-sm text-ink/75">{lesson.summaryEn}</p>}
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

function praiseFor(starCount: number, xp: number, xpGain: number, replay: boolean): string {
  const starLabel =
    starCount >= 3 ? "three stars" : starCount === 2 ? "two stars" : starCount === 1 ? "one star" : "no stars yet";
  if (replay && xpGain === 0) {
    if (starCount >= 3) return `Three stars locked — replay complete, no XP farm. Path XP ${xp}.`;
    return `Replay stamped — ${starLabel} (${starsText(starCount)}). No extra XP. Path XP ${xp}.`;
  }
  if (starCount >= 3) return `Excellent work — three stars (${starsText(3)}). Path XP ${xp}.`;
  if (starCount >= 2) return `Solid practice — two stars (${starsText(2)}). Keep the steady pace.`;
  if (starCount >= 1) {
    return `Lesson stamped — one star (${starsText(1)}). Replay anytime for a stronger set (no XP farm).`;
  }
  return `Lesson stamped — ${starLabel} (${starsText(0)}). Replay anytime for a stronger set (no XP farm).`;
}
