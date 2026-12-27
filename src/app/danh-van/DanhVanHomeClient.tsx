"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import {
  BADGE_LABELS,
  continuePathHref,
  DEMO_UNLOCK_ALL_PATH,
  getPathLesson,
  getWorldLessons,
  LEARNING_WORLDS,
  lessonMapStatus,
  loadPathProgress,
  masteredSkillSummaries,
  pathMastery,
  skillsDueForReview,
  starsText,
  type LessonMapStatus,
  type PathProgressState,
} from "@/lib/phonics/learningPath";

const STATUS_LABEL: Record<LessonMapStatus, string> = {
  locked: "Locked",
  available: "Open",
  completed: "Done",
  mastered: "Mastered",
};

function continueLessonLabel(progress: PathProgressState): {
  href: string;
  titleEn: string;
  durationMin: number;
} {
  const href = continuePathHref(progress);
  const id = href.split("/").pop() ?? "w0-l01";
  const lesson = getPathLesson(id);
  return {
    href,
    titleEn: lesson?.titleEn ?? "Sound a",
    durationMin: lesson?.durationMin ?? 3,
  };
}

export function DanhVanHomeClient() {
  const [progress, setProgress] = useState<PathProgressState | null>(null);

  useEffect(() => {
    setProgress(loadPathProgress());
  }, []);

  if (!progress) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-10 text-ink/75">Loading…</p>
      </div>
    );
  }

  const mastery = pathMastery(progress);
  const next = continueLessonLabel(progress);
  const due = skillsDueForReview(progress, 6);
  const mastered = masteredSkillSummaries(progress, 8);
  const startLabel = `Start ${next.titleEn} · ${next.durationMin} min`;

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <header className="mb-6 flex items-start justify-between gap-3">
        <div>
          <BrandMark />
          <p className="quiet-label mt-3">Learn · Foundations → Worlds</p>
          <h1 className="mt-1 font-display text-3xl text-ink">Đánh Vần</h1>
          <p className="mt-1 text-ink/75">Southern first · Hear → Recognize → Say → Recall</p>
          <p className="mt-1 text-sm text-ink/75">
            Blending uses spelling sounds such as bờ, not letter names such as bê. The same examples
            start in Alphabet.
          </p>
        </div>
        <Link href="/" className="teacher-btn-secondary px-4 py-2 text-sm">
          Home
        </Link>
      </header>

      <section className="ami-card px-4 py-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="quiet-label">Your next lesson</p>
            <p className="mt-1 font-display text-2xl text-ink">{next.titleEn}</p>
            <p className="mt-1 text-sm text-ink/75">
              ~{next.durationMin} min · Foundations path
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-ink/75">XP</p>
            <p className="font-display text-2xl text-coral-ink">{progress.xp}</p>
            {progress.streakDays > 0 ? (
              <p className="text-xs text-ink/75">{progress.streakDays}-day streak</p>
            ) : null}
          </div>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all"
            style={{ width: `${mastery.pct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-ink/75">
          {mastery.completed}/{mastery.total} playable micro-lessons
        </p>
        <Link href={next.href} className="teacher-btn-primary mt-5 w-full text-center">
          {startLabel}
        </Link>
        <Link href="/danh-van/review" className="teacher-btn-secondary mt-3 w-full text-center">
          Daily Review{due.length ? ` · ${due.length} due` : ""}
        </Link>
        <Link href="/hear-write" className="teacher-btn-secondary mt-3 w-full text-center">
          Hear & Write · vần combos
        </Link>
      </section>

      {progress.badges.length ? (
        <section className="mt-5 ami-card px-4 py-4">
          <p className="quiet-label">Badges</p>
          <ul className="mt-2 space-y-1 text-sm text-ink/75">
            {progress.badges.map((id) => (
              <li key={id}>★ {BADGE_LABELS[id] ?? id}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {mastered.length ? (
        <section className="mt-5 ami-card px-4 py-4">
          <p className="quiet-label">Mastery · familiar & mastered</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {mastered.map((s) => (
              <li
                key={s.id}
                className="rounded-full bg-coral/10 px-2.5 py-1 text-xs text-ink/75 ring-1 ring-coral/25"
              >
                {s.labelEn}
                <span className="ml-1 text-coral-ink">· {s.level}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {due.length ? (
        <p className="mt-4 text-xs text-ink/75">
          Spaced review due: {due.length} skill{due.length === 1 ? "" : "s"} — open{" "}
          <Link href="/danh-van/review" className="text-coral-ink underline-offset-2 hover:underline">
            Daily Review
          </Link>
          .
        </p>
      ) : null}

      <details className="mt-8 group">
        <summary className="cursor-pointer list-none rounded-2xl bg-soft/80 px-4 py-3 text-sm text-ink/75 ring-1 ring-[#e8d9c8] marker:content-none [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-2">
            <span>
              <span className="font-medium text-ink">Browse full path</span>
              <span className="mt-0.5 block text-xs text-ink/75">
                Foundations + 12 worlds · 149 micro-lessons (collapsed)
              </span>
            </span>
            <span className="text-coral-ink group-open:rotate-180 transition-transform" aria-hidden>
              ▾
            </span>
          </span>
        </summary>

        <section className="mt-4" aria-labelledby="world-map-heading">
          <h2 id="world-map-heading" className="sr-only">
            World map
          </h2>

          <ol className="relative mt-2 space-y-8 border-l-2 border-coral/25 pl-5">
            {LEARNING_WORLDS.map((world) => {
              const lessons = getWorldLessons(world.id);
              const playableLessons = lessons.filter((l) => l.playable);
              const done = playableLessons.filter(
                (l) =>
                  lessonMapStatus(progress, l.id) === "completed" ||
                  lessonMapStatus(progress, l.id) === "mastered",
              ).length;
              return (
                <li key={world.id} className="relative">
                  <span
                    className={`absolute -left-[1.66rem] top-1 flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                      world.playable ? "bg-coral-deep text-paper" : "bg-ink/15 text-ink/75"
                    }`}
                    aria-hidden
                  >
                    {world.order}
                  </span>
                  <div className={`ami-card px-4 py-4 ${world.playable ? "" : "opacity-70"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-lg text-ink">{world.titleEn}</p>
                        <p className="text-sm text-ink/75" lang="vi">
                          {world.titleVi}
                        </p>
                        <p className="mt-1 text-xs text-ink/75">{world.summaryEn}</p>
                      </div>
                      <p className="shrink-0 text-xs text-ink/75">
                        {world.playable ? `${done}/${playableLessons.length}` : "Soon"}
                      </p>
                    </div>

                    {world.playable ? (
                      <ul className="mt-4 space-y-2">
                        {lessons.map((lesson) => {
                          const status = lessonMapStatus(progress, lesson.id);
                          const rec = progress.lessons[lesson.id];
                          const open = status !== "locked";
                          return (
                            <li key={lesson.id}>
                              {open ? (
                                <Link
                                  href={`/danh-van/path/${lesson.id}`}
                                  className="flex items-center justify-between gap-2 rounded-2xl bg-soft/80 px-3 py-2.5 transition hover:bg-soft"
                                >
                                  <span>
                                    <span className="text-xs text-ink/75">
                                      L{lesson.order} · ~{lesson.durationMin}m
                                    </span>
                                    <span className="block text-sm font-medium text-ink">
                                      {lesson.titleEn}
                                    </span>
                                  </span>
                                  <span className="shrink-0 text-right text-xs text-ink/75">
                                    <span className="block text-coral-ink">
                                      {rec?.completed
                                        ? starsText(rec.stars ?? 0)
                                        : STATUS_LABEL[status]}
                                    </span>
                                  </span>
                                </Link>
                              ) : (
                                <div className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 opacity-50">
                                  <span>
                                    <span className="text-xs text-ink/75">L{lesson.order}</span>
                                    <span className="block text-sm text-ink/75">
                                      {lesson.titleEn}
                                    </span>
                                  </span>
                                  <span className="text-xs text-ink/75">Locked</span>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-3 text-xs text-ink/75">
                        12 lessons defined — unlock after earlier worlds. Not playable in this MVP.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </details>

      <details className="mt-6">
        <summary className="cursor-pointer text-xs text-ink/75 underline-offset-2 hover:underline">
          Classic intro & tester notes
        </summary>
        <div className="mt-3 space-y-3 rounded-2xl bg-soft/60 px-4 py-3 text-sm text-ink/75">
          {DEMO_UNLOCK_ALL_PATH ? (
            <p className="text-xs text-ink/75">
              Demo unlock on — all 149 playable lessons open (mastery gates off).
            </p>
          ) : (
            <p className="text-xs text-ink/75">
              Sequential unlock on — finish each lesson to open the next.
            </p>
          )}
          <p>
            Legacy 12-lesson pack still available for quick drills.
          </p>
          <Link
            href="/danh-van/lesson/ba-sac"
            className="teacher-btn-secondary inline-flex w-full text-center text-sm"
          >
            Intro demo: bờ → a → ba → sắc → bá
          </Link>
        </div>
      </details>

      <p className="mt-8 text-xs text-ink/75">
        Record/replay only — no invented pronunciation or tone scores. Authored sequences only.
      </p>
    </div>
  );
}
