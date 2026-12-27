"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import {
  JOURNEY_UNITS,
  isJourneyUnitUnlocked,
  journeyLessonStatus,
  loadJourneyProgress,
  markJourneyLessonComplete,
  resolveContinueLearning,
  unitLiveProgress,
  type ContinueLearningTarget,
  type JourneyLessonStatus,
  type JourneyProgressState,
} from "@/lib/journey";
import { loadPathProgress, type PathProgressState } from "@/lib/phonics/learningPath";
import { loadProgress, type ProgressState } from "@/lib/progress";

const STATUS_LABEL: Record<JourneyLessonStatus, string> = {
  locked: "Locked",
  available: "Open",
  completed: "Done — review",
  coming_soon: "Coming soon",
};

export function LearnPathClient() {
  const [ready, setReady] = useState(false);
  const [journey, setJourney] = useState<JourneyProgressState | null>(null);
  const [alphabet, setAlphabet] = useState<ProgressState | null>(null);
  const [path, setPath] = useState<PathProgressState | null>(null);
  const [continueTarget, setContinueTarget] = useState<ContinueLearningTarget | null>(null);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const refresh = () => {
      const j = loadJourneyProgress();
      const a = loadProgress();
      const p = loadPathProgress();
      setJourney(j);
      setAlphabet(a);
      setPath(p);
      const target = resolveContinueLearning(j, a, p);
      setContinueTarget(target);
      setExpandedUnits((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        return { [target.unitId]: true };
      });
      setReady(true);
    };
    refresh();
    const id = window.setInterval(refresh, 12_000);
    return () => window.clearInterval(id);
  }, []);

  if (!ready || !journey || !alphabet || !path || !continueTarget) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-10 text-ink/75">Loading path…</p>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-6">
        <BrandMark />
        <p className="quiet-label mt-3">Guided Vietnamese course</p>
        <h1 className="mt-1 font-display text-3xl text-ink">Learn</h1>
        <p className="mt-1 text-ink/75">
          Full curriculum · current section open · other worlds collapsed
        </p>
      </header>

      <section className="ami-card px-4 py-5">
        <p className="quiet-label">Main demo · heritage</p>
        <p className="mt-1 font-display text-xl text-ink">Tin nhắn gia đình · Family Inbox</p>
        <p className="mt-1 text-sm text-ink/75">
          Hear → Decode → Reply · fictional family texts · not gated behind alphabet
        </p>
        <Link href="/family-inbox" className="teacher-btn-primary mt-3 w-full text-center">
          Open Family Inbox
        </Link>
      </section>

      <section className="ami-card mt-4 px-4 py-5">
        <p className="quiet-label">Brand-new path</p>
        <p className="mt-1 font-display text-xl text-ink">Bảng chữ cái · Alphabet</p>
        <p className="mt-1 text-sm text-ink/75">
          Seven letter groups · 29-letter chart · Southern first · ~3 min
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Link href="/alphabet" className="teacher-btn-secondary flex-1 text-center">
            Open Alphabet
          </Link>
          <Link href="/alphabet/chart" className="teacher-btn-secondary flex-1 text-center">
            29-letter chart
          </Link>
        </div>
        <Link
          href="/learn/u1-l01"
          className="mt-3 block text-center text-sm font-medium text-coral-ink underline"
        >
          Optional · Try a lesson (Saigon café Xin chào)
        </Link>
      </section>

      <section className="ami-card mt-4 px-4 py-5">
        <p className="quiet-label">Continue · Guided course</p>
        <p className="mt-1 font-display text-xl text-ink">
          Unit {continueTarget.unitId.replace("u", "")} · {continueTarget.unitTitle}
        </p>
        <p className="mt-1 text-sm text-ink/75">
          {continueTarget.lessonTitle}
          {continueTarget.durationMin > 0 ? ` · ~${continueTarget.durationMin} min` : ""}
        </p>
        <p className="mt-1 text-xs text-ink/75">{continueTarget.progressLabel}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all"
            style={{ width: `${continueTarget.progressPct}%` }}
          />
        </div>
        <Link
          href={continueTarget.href}
          className="teacher-btn-primary mt-4 w-full text-center"
          onClick={() => {
            if (
              continueTarget.lessonId === "u7-library" ||
              continueTarget.lessonId === "u3-more" ||
              continueTarget.lessonId === "u4-hub"
            ) {
              markJourneyLessonComplete(continueTarget.lessonId);
            }
          }}
        >
          Continue Learning
        </Link>
      </section>

      <section className="ami-card mt-4 px-4 py-4">
        <p className="quiet-label">Standalone path</p>
        <p className="mt-1 font-display text-lg text-ink">Đánh Vần · Build syllables</p>
        <p className="mt-1 text-sm text-ink/75">
          Foundations Hear → Recognize → Say → Recall — progress stays separate from guided lessons
          and Alphabet Foundations.
        </p>
        <Link href="/danh-van" className="teacher-btn-secondary mt-3 w-full text-center">
          Open Đánh Vần · Build syllables
        </Link>
      </section>

      <ol className="relative mt-8 space-y-8 border-l-2 border-coral/25 pl-5">
        {JOURNEY_UNITS.map((unit) => {
          const unlocked = isJourneyUnitUnlocked(unit.id, journey, alphabet, path);
          const prog = unitLiveProgress(unit.id, journey, alphabet, path);
          const isCurrent = unit.id === continueTarget.unitId;
          const expanded = expandedUnits[unit.id] ?? isCurrent;
          return (
            <li key={unit.id} className="relative">
              <span
                className={`absolute -left-[1.66rem] top-1 flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                  unlocked ? "bg-coral-deep text-paper" : "bg-ink/15 text-ink/75"
                }`}
                aria-hidden
              >
                {unit.order}
              </span>
              <div className={`ami-card px-4 py-4 ${unlocked ? "" : "opacity-60"}`}>
                <button
                  type="button"
                  className="flex w-full flex-wrap items-start justify-between gap-2 text-left"
                  aria-expanded={expanded}
                  onClick={() =>
                    setExpandedUnits((prev) => ({ ...prev, [unit.id]: !expanded }))
                  }
                >
                  <div>
                    <p className="font-display text-lg text-ink">
                      Unit {unit.order} · {unit.titleEn}
                      {isCurrent ? (
                        <span className="ml-2 text-xs font-sans font-medium text-coral-ink">
                          Current
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-ink/75" lang="vi">
                      {unit.titleVi}
                    </p>
                    <p className="mt-1 text-sm text-ink/75">{unit.blurb}</p>
                  </div>
                  <p className="text-xs text-ink/75">
                    {prog.total > 0
                      ? `${prog.completed}/${prog.total} live`
                      : `Target ${unit.targetLessonCount} · shell`}
                    <span className="ml-2 text-coral-ink" aria-hidden>
                      {expanded ? "▾" : "▸"}
                    </span>
                  </p>
                </button>

                {expanded ? (
                  !unlocked ? (
                    <p className="mt-3 text-sm text-ink/75">
                      {unit.id === "u7"
                        ? "Finish Unit 2 · Dấu Thanh to unlock karaoke hooks."
                        : "Finish the previous unit’s live lessons to unlock."}
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-2">
                      {unit.lessons.map((lesson) => {
                        const status = journeyLessonStatus(lesson, journey, alphabet, path);
                        const clickable =
                          (status === "available" || status === "completed") && Boolean(lesson.href);
                        const inner = (
                          <>
                            <span className="font-medium text-ink">{lesson.titleEn}</span>
                            <span className="text-xs text-ink/75">
                              {STATUS_LABEL[status]}
                              {lesson.durationMin > 0 ? ` · ${lesson.durationMin}m` : ""}
                            </span>
                          </>
                        );
                        return (
                          <li key={lesson.id}>
                            {clickable ? (
                              <Link
                                href={lesson.href!}
                                className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-sm ring-1 ${
                                  status === "completed"
                                    ? "bg-coral/10 ring-coral/25"
                                    : "bg-soft ring-transparent hover:bg-paper"
                                }`}
                                onClick={() => {
                                  if (
                                    lesson.id === "u7-library" ||
                                    lesson.id === "u3-more" ||
                                    lesson.id === "u4-hub"
                                  ) {
                                    markJourneyLessonComplete(lesson.id);
                                  }
                                }}
                              >
                                {inner}
                              </Link>
                            ) : (
                              <div className="flex items-center justify-between gap-2 rounded-2xl bg-ink/[0.03] px-3 py-2.5 text-sm text-ink/75">
                                {inner}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mt-8 text-center text-sm text-ink/75">
        Demos and tester notes stay off the main path — see{" "}
        <Link href="/danh-van" className="font-medium text-coral-ink underline-offset-2 hover:underline">
          Đánh Vần · Build syllables
        </Link>{" "}
        for the Foundations map.
      </p>
    </div>
  );
}
