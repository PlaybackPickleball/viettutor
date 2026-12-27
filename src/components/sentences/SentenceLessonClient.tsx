"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import {
  getEssentialLesson,
  isEssentialLessonUnlocked,
  isSentenceComplete,
  lessonSentences,
  loadSentencesProgress,
  type SentencesProgressState,
} from "@/lib/sentences";

type Props = { lessonId: string };

export function SentenceLessonClient({ lessonId }: Props) {
  const lesson = getEssentialLesson(lessonId);
  const [progress, setProgress] = useState<SentencesProgressState | null>(null);

  useEffect(() => setProgress(loadSentencesProgress()), []);

  const unlocked = useMemo(
    () => (lesson && progress ? isEssentialLessonUnlocked(lesson.id, progress) : false),
    [lesson, progress],
  );
  const sentences = useMemo(() => (lesson ? lessonSentences(lesson) : []), [lesson]);

  if (!lesson || !progress || !unlocked) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader
          backHref="/sentences"
          backLabel="Sentences"
          title={lesson ? lesson.titleEn : "We couldn’t find that lesson"}
        />
        {lesson && progress ? (
          <p className="text-ink/80">This one opens after you finish the lesson before it.</p>
        ) : null}
      </div>
    );
  }

  const firstTodo = sentences.find((s) => !isSentenceComplete(s.id, progress)) ?? sentences[0];

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <LessonHeader
        backHref="/sentences"
        backLabel="Sentences"
        title={lesson.titleEn}
        titleVi={lesson.titleVi}
      />

      <ol className="space-y-2">
        {sentences.map((s) => {
          const done = isSentenceComplete(s.id, progress);
          return (
            <li key={s.id}>
              <Link
                href={`/sentences/${lessonId}/${s.id}`}
                className="flex items-start justify-between gap-2 rounded-2xl bg-soft px-3 py-2.5 text-sm transition hover:bg-paper"
              >
                <span>
                  <span className="text-xs text-ink/75">{s.order}.</span>{" "}
                  <span className="font-medium text-ink" lang="vi">
                    {s.vi}
                  </span>
                  <span className="mt-0.5 block text-xs text-ink/75">{s.en}</span>
                </span>
                <span className="shrink-0 text-xs text-coral-ink">{done ? "Done" : ""}</span>
              </Link>
            </li>
          );
        })}
      </ol>

      {firstTodo ? (
        <LessonAction>
          <Link
            href={`/sentences/${lessonId}/${firstTodo.id}`}
            className="teacher-btn-primary w-full text-center"
          >
            {isSentenceComplete(firstTodo.id, progress) ? "Practice again" : `Continue: ${firstTodo.vi}`}
          </Link>
        </LessonAction>
      ) : null}
    </div>
  );
}
