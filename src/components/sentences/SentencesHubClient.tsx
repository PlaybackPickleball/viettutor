"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import {
  isEssentialLessonComplete,
  isEssentialLessonUnlocked,
  isSentenceComplete,
  listEssentialLessons,
  loadSentencesProgress,
  type SentencesProgressState,
} from "@/lib/sentences";

export function SentencesHubClient() {
  const [progress, setProgress] = useState<SentencesProgressState | null>(null);
  const lessons = useMemo(() => listEssentialLessons(), []);

  useEffect(() => setProgress(loadSentencesProgress()), []);

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <LessonHeader backHref="/learn" backLabel="Learn" title="Everyday sentences" titleVi="Câu" />
      <p className="text-ink/80">{lessons.length} lessons, ten sentences each, in Southern Vietnamese.</p>
      <p className="mt-2 text-sm text-ink/75">
        These use tôi and bạn. With family and friends, people more often say anh, chị or em.
      </p>

      <ol className="mt-6 space-y-3">
        {(progress ? lessons : []).map((lesson) => {
          const unlocked = isEssentialLessonUnlocked(lesson.id, progress!);
          const done = isEssentialLessonComplete(lesson.id, progress!);
          const doneCount = lesson.sentenceIds.filter((id) => isSentenceComplete(id, progress!)).length;
          return (
            <li key={lesson.id}>
              {unlocked ? (
                <Link
                  href={`/sentences/${lesson.id}`}
                  className="ami-card block px-4 py-4 transition hover:bg-paper/60"
                >
                  <p className="quiet-label">
                    Lesson {lesson.order}
                    {done ? " · done" : ` · ${doneCount} of ${lesson.sentenceIds.length}`}
                  </p>
                  <p className="mt-1 font-display text-xl text-ink">{lesson.titleEn}</p>
                  <p className="text-sm text-ink/75" lang="vi">
                    {lesson.titleVi}
                  </p>
                </Link>
              ) : (
                <div className="ami-card px-4 py-4 bg-soft">
                  <p className="quiet-label">Lesson {lesson.order} · opens later</p>
                  <p className="mt-1 font-display text-xl text-ink">{lesson.titleEn}</p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
