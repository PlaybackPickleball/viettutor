"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LessonHeader, minutesLeft } from "@/components/lesson/LessonHeader";
import { VocabFlashcard } from "@/components/vocabulary/VocabFlashcard";
import { loadLessonStep, saveLessonStep } from "@/lib/nav/lessonStep";
import {
  getPackLesson,
  gradePackWord,
  isPackLessonUnlocked,
  loadPackProgress,
  markPackWordSpoken,
  packLessonWords,
} from "@/lib/vocabulary";
import { introduceWords, loadMasteryState, saveMasteryState } from "@/lib/vocabulary/mastery";

type Props = { lessonId: string };

export function VocabLessonClient({ lessonId }: Props) {
  const router = useRouter();
  const lesson = getPackLesson(lessonId);
  const { neu, review } = useMemo(
    () => (lesson ? packLessonWords(lesson) : { neu: [], review: [] }),
    [lesson],
  );
  const queue = useMemo(() => [...review, ...neu], [review, neu]);
  const [index, setIndex] = useState(0);
  const [unlocked] = useState(() => isPackLessonUnlocked(lessonId, loadPackProgress()));

  const stepKey = `/vocab/pack/${lessonId}`;

  useEffect(() => {
    setIndex(loadLessonStep(stepKey, queue.length));
  }, [stepKey, queue.length]);

  if (!lesson) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader backHref="/vocab/pack" backLabel="Words" title="We couldn’t find that lesson" />
        <Link href="/vocab/pack" className="teacher-btn-secondary mt-4 inline-block">
          See all word lessons
        </Link>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader backHref="/vocab/pack" backLabel="Words" title={lesson.titleEn} />
        <p className="text-ink/80">This one opens after you finish the lesson before it.</p>
        <Link href="/vocab/pack" className="teacher-btn-secondary mt-4 inline-block">
          See all word lessons
        </Link>
      </div>
    );
  }

  const word = queue[index];

  function goToQuiz() {
    let state = loadMasteryState();
    state = introduceWords(
      state,
      queue.map((w) => w.id),
    );
    saveMasteryState(state);
    saveLessonStep(stepKey, 0);
    router.push(`/vocab/pack/${lessonId}/quiz`);
  }

  function advance() {
    if (index + 1 >= queue.length) {
      goToQuiz();
      return;
    }
    saveLessonStep(stepKey, index + 1);
    setIndex(index + 1);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="studio-shell scene-wash">
      <LessonHeader
        backHref="/vocab/pack"
        backLabel="Words"
        title={lesson.titleEn}
        titleVi={lesson.titleVi}
        step={index + 1}
        total={queue.length + 1}
        minutesLeft={minutesLeft(8, index, queue.length + 1)}
      />

      {word ? (
        <VocabFlashcard
          key={word.id}
          word={word}
          onSpoken={() => markPackWordSpoken(word.id)}
          onKnow={() => {
            gradePackWord(word.id, "know");
            advance();
          }}
          onAgain={() => {
            gradePackWord(word.id, "again");
            advance();
          }}
        />
      ) : null}
    </div>
  );
}
