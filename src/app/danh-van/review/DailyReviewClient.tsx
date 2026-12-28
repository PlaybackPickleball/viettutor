"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ReviewResult } from "@/components/lesson/ReviewResult";
import { ListenControls } from "@/components/ListenControls";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import { stopSpeaking } from "@/lib/audio";
import { needsHomePathChooser, resolveHomePrimary } from "@/lib/experience/resume";
import { browserStore } from "@/lib/experience/store";
import {
  allDueReviewKeys,
  currentReviewSession,
  gradeReviewItem,
  loadReviewSources,
  markReviewed,
  nextReviewDay,
  remainingReviewKeys,
  reviewItemFromKey,
  type ReviewGrade,
  type ReviewSession,
} from "@/lib/review/queue";
import { packImageUrl, vocabNativePathForWord } from "@/lib/vocabulary";

type NextUp = { href: string; label: string };

function nextUp(): NextUp {
  const store = browserStore();
  if (needsHomePathChooser(store)) return { href: "/", label: "Choose where to start" };
  const target = resolveHomePrimary(store);
  return { href: target.href, label: `Next: ${target.lessonTitle}` };
}

function dayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function DailyReviewClient() {
  /** Fixed for the whole sitting, so grading an item never moves the others. */
  const [session, setSession] = useState<ReviewSession | null>(null);
  const [revealed, setRevealed] = useState(false);
  const grading = useRef<string | null>(null);

  function start() {
    setSession(currentReviewSession());
    setRevealed(false);
    grading.current = null;
  }

  useEffect(() => {
    start();
    return () => stopSpeaking();
  }, []);

  if (!session) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/practice" backLabel="Practice" title="Review" titleVi="Ôn tập" />
        <p className="text-ink/75">Loading…</p>
      </div>
    );
  }

  const total = session.keys.length;
  const key = remainingReviewKeys(session)[0];
  const item = key ? reviewItemFromKey(key, loadReviewSources()) : null;

  if (!key || !item) {
    const sources = loadReviewSources();
    const left = allDueReviewKeys(sources).length;
    const nextDay = nextReviewDay(sources);
    const next = nextUp();
    return (
      <div className="studio-shell animate-riseIn">
        <LessonHeader
          backHref="/practice"
          backLabel="Practice"
          title={total > 0 ? "Review complete" : "You’re caught up"}
          art={total > 0 ? false : undefined}
        />
        {total > 0 ? <ReviewResult done={session.doneKeys.length} total={total} unit="items" /> : null}
        <p className={total > 0 ? "mt-3 text-center text-ink/80" : "text-ink/80"} role="status">
          {total > 0 ? "" : "Nothing is due right now. "}
          {left > 0
            ? `${left} more ${left === 1 ? "is" : "are"} ready whenever you are.`
            : nextDay
              ? `Your next review is ${dayLabel(nextDay)}.`
              : ""}
        </p>
        <LessonAction>
          <Link href={next.href} className="teacher-btn-primary w-full text-center">
            {next.label}
          </Link>
          {left > 0 ? (
            <button type="button" className="text-link" onClick={start}>
              Review more
            </button>
          ) : (
            <Link href="/practice" className="text-link">
              Back to practice
            </Link>
          )}
        </LessonAction>
      </div>
    );
  }

  function grade(result: ReviewGrade) {
    // A quick second tap must not grade the next item.
    if (!item || !session || grading.current === item.key) return;
    grading.current = item.key;
    stopSpeaking();
    gradeReviewItem(item, result, browserStore());
    setSession(markReviewed(session, item.key));
    setRevealed(false);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref="/practice"
        backLabel="Practice"
        title="Review"
        titleVi="Ôn tập"
        step={session.doneKeys.length + 1}
        total={total}
        unit="Item"
      />

      <section key={item.key} className="ami-card px-4 py-5 text-center" aria-live="polite">
        <p className={`font-hand text-ink ${item.vi.length > 12 ? "text-3xl" : "text-5xl"}`} lang="vi">
          {item.vi}
        </p>
        <ListenControls
          className="mt-4 justify-center"
          text={item.listenText}
          phoneticHint={item.kind === "skill" ? item.phoneticHint : undefined}
          nativePath={item.kind === "pack" ? vocabNativePathForWord(item.word) : undefined}
          onContinueWithoutAudio={revealed ? undefined : () => setRevealed(true)}
        />
        {revealed ? (
          <>
            {item.kind === "pack" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={packImageUrl(item.word)}
                alt=""
                width={1254}
                height={1254}
                className="mx-auto mt-4 h-28 w-28 rounded-2xl bg-paper object-contain"
              />
            ) : null}
            <p className="mt-4 text-lg text-ink">{item.en}</p>
          </>
        ) : (
          <p className="mt-4 text-sm text-ink/75">Do you remember what it means?</p>
        )}
      </section>

      <details key={`more-${item.key}`} className="mt-4 rounded-2xl bg-soft px-4">
        <summary className="flex cursor-pointer items-center text-sm font-medium text-ink">
          Say or write it (optional)
        </summary>
        <div className="pb-4">
          <SpeakCompareAssess itemId={`review-${item.key}`} expectedText={item.vi} />
          <Link href={`/hear-write?written=${encodeURIComponent(item.vi)}`} className="text-link mt-2 w-full">
            Practice writing it
          </Link>
        </div>
      </details>

      <LessonAction>
        {revealed ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="teacher-btn-secondary" onClick={() => grade("again")}>
              Again
            </button>
            <button type="button" className="teacher-btn-primary" onClick={() => grade("know")}>
              I remember
            </button>
          </div>
        ) : (
          <button type="button" className="teacher-btn-primary w-full" onClick={() => setRevealed(true)}>
            Show meaning
          </button>
        )}
      </LessonAction>
    </div>
  );
}
