"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import {
  isPackLessonComplete,
  isPackLessonUnlocked,
  listPackLessons,
  loadPackProgress,
  packMasteryStats,
  type PackProgressState,
} from "@/lib/vocabulary";

export function VocabPackHubClient() {
  const [state, setState] = useState<PackProgressState | null>(null);

  useEffect(() => {
    setState(loadPackProgress());
  }, []);

  const lessons = listPackLessons();
  const nextLesson = state
    ? lessons.find((l) => !isPackLessonComplete(l.id, state) && isPackLessonUnlocked(l.id, state))
    : undefined;
  const stats = state ? packMasteryStats(state) : null;

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <LessonHeader backHref="/learn" backLabel="Learn" title="First 100 words" titleVi="Từ vựng" />
      {stats ? (
        <p className="mb-4 text-ink/80">
          {stats.lessonsCompleted} of {stats.lessonsTotal} lessons done.
        </p>
      ) : null}

      <ol className="space-y-2">
        {lessons.map((lesson) => {
          const unlocked = state ? isPackLessonUnlocked(lesson.id, state) : lesson.order === 1;
          const done = state ? isPackLessonComplete(lesson.id, state) : false;
          const inner = (
            <>
              <span>
                <span className="font-medium text-ink">{lesson.titleEn}</span>
                <span className="mt-0.5 block text-xs text-ink/75">
                  {lesson.newWordIds.length} new words
                  {lesson.reviewWordIds.length ? ` · ${lesson.reviewWordIds.length} review` : ""}
                </span>
              </span>
              <span className="shrink-0 text-xs text-ink/75">
                {done ? "Done" : unlocked ? "Open" : "Opens later"}
              </span>
            </>
          );
          return (
            <li key={lesson.id}>
              {unlocked ? (
                <Link
                  href={`/vocab/pack/${lesson.id}`}
                  className={`flex items-center justify-between gap-3 rounded-2xl px-3 py-3 text-sm ring-1 ${
                    done ? "bg-coral/10 ring-coral/25" : "bg-soft ring-transparent hover:bg-paper"
                  }`}
                >
                  {inner}
                </Link>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink/[0.03] px-3 py-3 text-sm text-ink/75">
                  {inner}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap gap-x-5">
        <Link href="/vocab" className="text-link">
          Saved words
        </Link>
        <Link href="/vocab/pack/review" className="text-link">
          Review these words
        </Link>
      </div>

      {state ? (
        <LessonAction>
          <Link
            href={nextLesson ? `/vocab/pack/${nextLesson.id}` : "/sentences"}
            className="teacher-btn-primary w-full text-center"
          >
            {nextLesson ? `Continue: ${nextLesson.titleEn}` : "Next: Sentences"}
          </Link>
        </LessonAction>
      ) : null}
    </div>
  );
}
