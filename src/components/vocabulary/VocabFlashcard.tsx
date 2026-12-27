"use client";

import { useEffect, useRef, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { ListenControls } from "@/components/ListenControls";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import { PronunciationExercise } from "@/components/pronunciation/PronunciationExercise";
import { detectToneId } from "@/lib/phonics/engine";
import { PRONUNCIATION_COACH_OPT_IN } from "@/lib/pronunciation/coachTypes";
import { packImageUrl, vocabNativePathForWord, type PackWord } from "@/lib/vocabulary";

type Props = {
  word: PackWord;
  /** When false, skip speak panel (list preview). */
  withSpeak?: boolean;
  /**
   * Opt-in ẤMi Viet pronunciation coach (local pitch heuristic).
   * Defaults to coach flag; set false to keep record/replay only.
   */
  withCoach?: boolean;
  onKnow?: () => void;
  onAgain?: () => void;
  onSpoken?: () => void;
  showActions?: boolean;
};

/** Picture, word, meaning, audio, and an optional place to say it. */
export function VocabFlashcard({
  word,
  withSpeak = true,
  withCoach = PRONUNCIATION_COACH_OPT_IN,
  onKnow,
  onAgain,
  onSpoken,
  showActions = true,
}: Props) {
  const [inView, setInView] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <article
        ref={rootRef}
        className="ami-card flex w-full flex-col overflow-hidden p-3 sm:p-4"
        aria-label={`${word.vi}: ${word.en}`}
      >
        <div className="relative mx-auto aspect-square w-full max-w-[13rem] overflow-hidden rounded-2xl bg-paper">
          {inView ? (
            // eslint-disable-next-line @next/next/no-img-element -- lazy public WebP; keep aspect via CSS
            <img
              src={packImageUrl(word)}
              alt=""
              width={1254}
              height={1254}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-contain object-center"
            />
          ) : (
            <div className="absolute inset-0 h-full w-full animate-pulse bg-ink/5" aria-hidden />
          )}
        </div>

        <p className="mt-3 text-center font-display text-3xl text-ink" lang="vi">
          {word.vi}
        </p>
        <p className="mt-1 text-center text-sm text-ink/75">{word.en}</p>

        <ListenControls
          className="mt-3 justify-center"
          text={word.vi}
          nativePath={vocabNativePathForWord(word)}
        />

        {withSpeak ? (
          <details className="mt-3 rounded-2xl bg-soft px-4">
            <summary className="flex cursor-pointer items-center text-sm font-medium text-ink">
              Say it aloud (optional)
            </summary>
            <div className="pb-4">
              {withCoach ? (
                <PronunciationExercise
                  toneId={detectToneId(word.vi)}
                  dialect="southern"
                  utterance={word.vi}
                  written={word.vi}
                  showWritten={false}
                  onCompleted={() => onSpoken?.()}
                />
              ) : (
                <SpeakCompareAssess
                  itemId={`pack-${word.id}`}
                  expectedText={word.vi}
                  onPracticed={onSpoken}
                />
              )}
            </div>
          </details>
        ) : null}
      </article>
      {showActions && onKnow && onAgain ? (
        <LessonAction>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="teacher-btn-secondary" onClick={onAgain}>
              Again
            </button>
            <button type="button" className="teacher-btn-primary" onClick={onKnow}>
              I know it
            </button>
          </div>
        </LessonAction>
      ) : null}
    </>
  );
}
