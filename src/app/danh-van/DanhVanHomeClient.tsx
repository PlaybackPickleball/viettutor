"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { reviewCount } from "@/lib/review/queue";
import {
  BADGE_LABELS,
  continuePathHref,
  getPathLesson,
  getWorldLessons,
  LEARNING_WORLDS,
  lessonMapStatus,
  loadPathProgress,
  masteredSkillSummaries,
  pathMastery,
  starsText,
  type LessonMapStatus,
  type PathProgressState,
} from "@/lib/phonics/learningPath";

const STATUS_LABEL: Record<LessonMapStatus, string> = {
  locked: "Opens later",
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
  const [due, setDue] = useState(0);

  useEffect(() => {
    setProgress(loadPathProgress());
    setDue(reviewCount());
  }, []);

  if (!progress) {
    return (
      <div className="studio-shell scene-wash">
        <p className="mt-10 text-ink/75">Loading…</p>
      </div>
    );
  }

  const mastery = pathMastery(progress);
  const next = continueLessonLabel(progress);
  const mastered = masteredSkillSummaries(progress, 8);

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <LessonHeader backHref="/learn" backLabel="Learn" title="Spelling aloud" titleVi="Đánh Vần" />
      <p className="text-ink/80">
        Join the sounds of letters to read whole words: <span lang="vi">bờ + a = ba</span>. You use each
        letter’s sound here, not its name.
      </p>

      <section className="mt-4">
        <div className="h-2 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-coral" style={{ width: `${mastery.pct}%` }} />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-3 text-sm text-ink/80">
          <p>
            {mastery.completed} of {mastery.total} lessons done
          </p>
          <p>
            <span data-testid="path-xp">{progress.xp}</span> XP
            {progress.streakDays > 1 ? ` · ${progress.streakDays}-day streak` : ""}
          </p>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-5">
          {due > 0 ? (
            <Link href="/danh-van/review" className="text-link">
              Review {due} item{due === 1 ? "" : "s"}
            </Link>
          ) : null}
          <Link href="/hear-write" className="text-link">
            Hear and write
          </Link>
        </div>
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
          <p className="quiet-label">Sounds you know</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {mastered.map((s) => (
              <li
                key={s.id}
                className="rounded-full bg-coral/10 px-2.5 py-1 text-xs text-ink/75 ring-1 ring-coral/25"
              >
                {s.labelEn}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <details className="mt-8 group">
        <summary className="cursor-pointer list-none rounded-2xl bg-soft/80 px-4 py-3 text-sm text-ink/75 ring-1 ring-[#e8d9c8] marker:content-none [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-2">
            <span>
              <span className="font-medium text-ink">See all lessons</span>
              <span className="mt-0.5 block text-xs text-ink/75">
                {mastery.total} lessons, in order
              </span>
            </span>
            <span className="text-coral-ink group-open:rotate-180 transition-transform" aria-hidden>
              ▾
            </span>
          </span>
        </summary>

        <section className="mt-4" aria-labelledby="world-map-heading">
          <h2 id="world-map-heading" className="sr-only">
            All lessons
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
                  <div className={`ami-card px-4 py-4 ${world.playable ? "" : "bg-soft"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-lg text-ink">{world.titleEn}</p>
                        <p className="text-sm text-ink/75" lang="vi">
                          {world.titleVi}
                        </p>
                        <p className="mt-1 text-xs text-ink/75">{world.summaryEn}</p>
                      </div>
                      <p className="shrink-0 text-xs text-ink/75">
                        {world.playable ? `${done}/${playableLessons.length}` : "Not available yet"}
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
                                      Lesson {lesson.order} · {lesson.durationMin} min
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
                                <div className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5">
                                  <span>
                                    <span className="text-xs text-ink/75">Lesson {lesson.order}</span>
                                    <span className="block text-sm text-ink/75">
                                      {lesson.titleEn}
                                    </span>
                                  </span>
                                  <span className="text-xs text-ink/75">Opens later</span>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-3 text-xs text-ink/75">
                        These lessons aren’t available yet.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </details>

      <Link href="/danh-van/lesson/ba-sac" className="text-link mt-4 self-start">
        Short introduction: from bờ to bá
      </Link>

      <LessonAction>
        <Link href={next.href} className="teacher-btn-primary w-full text-center">
          {mastery.completed > 0 ? "Continue" : "Start"}: {next.titleEn}
        </Link>
      </LessonAction>
    </div>
  );
}
