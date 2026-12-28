"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ReviewResult } from "@/components/lesson/ReviewResult";
import { ListenAndType } from "@/components/vocabulary/mastery/ListenAndType";
import { getPackWord, packImageUrl } from "@/lib/vocabulary";
import {
  completeDailyReviewSession,
  dueMasteryWordIds,
  loadMasteryState,
  pullMasteryFromServer,
  recordDailyReviewItem,
  recordListenAndType,
  saveMasteryState,
  type QuizQuestionKind,
} from "@/lib/vocabulary/mastery";

type Mode = "image" | "listen-type";

export function VocabDailyReviewClient() {
  const [ids, setIds] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("listen-type");
  const [done, setDone] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void (async () => {
      await pullMasteryFromServer();
      setIds(dueMasteryWordIds());
      setLoaded(true);
    })();
  }, []);

  const word = useMemo(() => {
    const id = ids[index];
    return id ? getPackWord(id) : null;
  }, [ids, index]);

  function goNext(graded: number) {
    setReviewed(graded);
    setRevealed(false);
    if (index + 1 >= ids.length) {
      if (graded > 0) saveMasteryState(completeDailyReviewSession(loadMasteryState()));
      setDone(true);
      return;
    }
    setIndex(index + 1);
    setMode(index % 2 === 0 ? "image" : "listen-type");
  }

  function grade(correct: boolean, kind: QuizQuestionKind) {
    const id = ids[index];
    if (!id) return;
    const state = loadMasteryState();
    saveMasteryState(
      kind === "typing"
        ? recordListenAndType(state, id, correct)
        : recordDailyReviewItem(state, id, correct, kind),
    );
    goNext(reviewed + 1);
  }

  if (!loaded) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/vocab/pack" backLabel="Words" title="Word review" />
        <p className="text-ink/75">Loading…</p>
      </div>
    );
  }

  if (done || !word) {
    return (
      <div className="studio-shell animate-riseIn">
        <LessonHeader
          backHref="/vocab/pack"
          backLabel="Words"
          title={done ? "Review complete" : "You’re caught up"}
          art={done ? false : undefined}
        />
        {done ? (
          <ReviewResult done={reviewed} total={ids.length} unit="words" />
        ) : (
          <p className="text-ink/80">Words come back here after you finish a word lesson.</p>
        )}
        <LessonAction>
          <Link href="/vocab/pack" className="teacher-btn-primary w-full text-center">
            Learn new words
          </Link>
        </LessonAction>
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref="/vocab/pack"
        backLabel="Words"
        title="Word review"
        step={index + 1}
        total={ids.length}
      />

      {mode === "listen-type" ? (
        <ListenAndType
          key={word.id}
          word={word}
          onResult={(ok) => grade(ok, "typing")}
          onSkip={() => goNext(reviewed)}
        />
      ) : (
        <section aria-live="polite">
          <h2 className="font-display text-lg text-ink">What is this in Vietnamese?</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={packImageUrl(word)}
            alt=""
            width={1254}
            height={1254}
            className="mx-auto mt-3 aspect-square w-full max-w-[13rem] rounded-2xl bg-paper object-contain p-2"
          />
          {revealed ? (
            <p className="mt-3 text-center">
              <span className="block font-display text-2xl text-ink" lang="vi">
                {word.vi}
              </span>
              <span className="text-ink/80">{word.en}</span>
            </p>
          ) : null}
          <LessonAction>
            {revealed ? (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="teacher-btn-secondary" onClick={() => grade(false, "image")}>
                  Again
                </button>
                <button type="button" className="teacher-btn-primary" onClick={() => grade(true, "image")}>
                  I remember
                </button>
              </div>
            ) : (
              <button type="button" className="teacher-btn-primary w-full" onClick={() => setRevealed(true)}>
                Show answer
              </button>
            )}
          </LessonAction>
        </section>
      )}
    </div>
  );
}
