"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
import { browserStore } from "@/lib/experience/store";
import { forgetTabPage } from "@/lib/nav/memory";
import { finishLessonScore, markFirstAnswer, startLessonScore, type LessonScore } from "@/lib/learn/stars";
import { loadResume, touchDanhVanActivity } from "@/lib/experience/resume";
import {
  completePathLesson,
  getNextPathLesson,
  getWorld,
  isChallengeLesson,
  isPathLessonComplete,
  isPathLessonUnlocked,
  loadPathProgress,
  recordExerciseResult,
  type LearningLesson,
  type PathProgressState,
  XP_PER_LESSON,
  XP_REVIEW_BONUS,
} from "@/lib/phonics/learningPath";

function PathLesson({ lesson, onReplay }: { lesson: LearningLesson; onReplay: () => void }) {
  const [progress, setProgress] = useState<PathProgressState | null>(null);
  const [exIndex, setExIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState<LessonScore | null>(null);
  const [gotReviewBonus, setGotReviewBonus] = useState(false);
  const [xpAwarded, setXpAwarded] = useState(0);
  const [wasReplay, setWasReplay] = useState(false);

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
    setScore(null);
    setGotReviewBonus(false);
    setXpAwarded(0);
    setWasReplay(false);
    startLessonScore(lesson.id, saved > 0);
    reviewBonusRef.current = false;
    touchDanhVanActivity(browserStore(), lesson.id, saved);
  }, [lesson.id, lesson.exercises.length]);

  const world = getWorld(lesson.worldId);
  const next = getNextPathLesson(lesson.id);
  const exercise = lesson.exercises[exIndex];
  const unlocked = progress ? isPathLessonUnlocked(progress, lesson.id) : lesson.order <= 1;

  if (!progress) {
    return (
      <div className="studio-shell">
        <p className="mt-10 text-ink/75">Loading lesson…</p>
      </div>
    );
  }

  if (!lesson.playable) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/danh-van" backLabel="Spelling aloud" title="Coming later" />
        <p className="text-ink/80">This lesson isn’t available yet.</p>
        <Link href="/danh-van" className="teacher-btn-primary mt-6 w-full text-center">
          Back to Spelling aloud
        </Link>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/danh-van" backLabel="Spelling aloud" title="This lesson opens later" />
        <p className="text-ink/80">Finish the lesson before it first.</p>
        <Link href="/danh-van" className="teacher-btn-primary mt-6 w-full text-center">
          Back to Spelling aloud
        </Link>
      </div>
    );
  }

  function handleResult(outcome: ExerciseOutcome) {
    if (!exercise || outcome === "ungraded") return;
    const ok = outcome === "correct";
    markFirstAnswer(lesson.id, exercise.id, ok);
    if (outcome === "revealed") return;
    if (ok && exercise.reviewBonus) {
      reviewBonusRef.current = true;
      setGotReviewBonus(true);
    }
    setProgress(recordExerciseResult(loadPathProgress(), exercise.skillIds, ok));
  }

  function handleContinue() {
    if (exIndex + 1 >= lesson.exercises.length) {
      const before = loadPathProgress();
      const replay = Boolean(before.lessons[lesson.id]?.completed);
      const result = finishLessonScore(lesson.id);
      const graded = result.stars !== null;
      const once = completePathLesson(
        before,
        lesson.id,
        graded ? result.correct : 0,
        graded ? result.total : 0,
        reviewBonusRef.current,
      );
      const gain = once.xp - before.xp;
      setProgress(once);
      setXpAwarded(gain);
      setWasReplay(replay);
      const kept = once.lessons[lesson.id]?.stars || null;
      const starsBefore = before.lessons[lesson.id]?.stars ?? 0;
      setScore({ ...result, best: kept, improved: starsBefore > 0 && (result.stars ?? 0) > starsBefore });
      setFinished(true);
      forgetTabPage(`/danh-van/path/${lesson.id}`);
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
      <div className="studio-shell animate-riseIn">
        <LessonHeader backHref="/danh-van" backLabel="Spelling aloud" title="Lesson complete" art={false} />
        <LessonResult lessonId={lesson.id} stars={score?.stars} best={score?.best} improved={score?.improved}>
          <p className="text-center text-sm text-ink/75">
            {xpAwarded > 0
              ? `+${xpAwarded} XP${gotReviewBonus && xpAwarded > XP_PER_LESSON ? `, including +${XP_REVIEW_BONUS} for review` : ""}`
              : wasReplay
                ? "You already earned the XP for this lesson."
                : null}
          </p>
        </LessonResult>
        <LessonAction>
          <Link
            href={next?.playable ? `/danh-van/path/${next.id}` : "/danh-van"}
            className="teacher-btn-primary w-full text-center"
          >
            {next?.playable ? `Next: ${next.titleEn}` : "Back to Spelling aloud"}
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
        backHref="/danh-van"
        backLabel="Spelling aloud"
        // The lesson title can name the sound being tested.
        title={exercise && hearsBeforeReading(exercise) ? "Listening check" : lesson.titleEn}
        titleVi={exercise && hearsBeforeReading(exercise) ? undefined : lesson.titleVi}
        step={exIndex + 1}
        total={lesson.exercises.length}
        minutesLeft={minutesLeft(lesson.durationMin, exIndex, lesson.exercises.length)}
        art={isChallengeLesson(lesson) ? "quiz" : undefined}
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

export const PathLessonClient = withReplay(PathLesson);
