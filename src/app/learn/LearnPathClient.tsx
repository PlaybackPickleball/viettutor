"use client";

import Link from "next/link";
import { useState } from "react";
import { AppHeader } from "@/components/nav/AppHeader";
import { useOnShow } from "@/hooks/useOnShow";
import { inboxOverall, loadFamilyInbox } from "@/lib/familyInbox/progress";
import {
  getJourneyUnit,
  journeyLessonStatus,
  type JourneyLesson,
  type JourneyLessonStatus,
} from "@/lib/journey";
import { loadRoadmap, nextRoadmapStage, type RoadmapStage } from "@/lib/learn/roadmap";

type LearnState = {
  stages: RoadmapStage[];
  nextId: string | null;
  inbox: { completed: number; total: number };
  firstWords: { lesson: JourneyLesson; status: JourneyLessonStatus }[];
};

function readLearn(): LearnState {
  const stages = loadRoadmap();
  return {
    stages,
    nextId: nextRoadmapStage(stages)?.id ?? null,
    inbox: inboxOverall(loadFamilyInbox()),
    firstWords: (getJourneyUnit("u1")?.lessons ?? []).map((lesson) => ({
      lesson,
      status: journeyLessonStatus(lesson),
    })),
  };
}

export function LearnPathClient() {
  const [state, setState] = useState<LearnState | null>(null);
  useOnShow(() => setState(readLearn()));

  return (
    <div className="studio-shell scene-wash overflow-x-hidden">
      <AppHeader title="Learn" titleVi="Học" />

      {!state ? <p className="text-ink/75">Loading…</p> : null}

      {state ? (
        <>
          <section aria-labelledby="roadmap-heading">
            <h2 className="font-display text-xl text-ink" id="roadmap-heading">
              Your roadmap
            </h2>
            <ol className="mt-3 space-y-2">
              {state.stages.map((stage) => (
                <Stage key={stage.id} stage={stage} next={stage.id === state.nextId} />
              ))}
            </ol>
          </section>

          <Link
            href="/family-inbox"
            className="mt-6 block rounded-[1.75rem] bg-coral/15 px-5 py-5 ring-1 ring-coral/30"
          >
            <span className="block text-sm text-ink/80" lang="vi">
              Tin nhắn gia đình
            </span>
            <span className="mt-1 block font-display text-2xl text-ink">Family Inbox</span>
            <span className="mt-1 block text-ink/80">
              Má texts you: “<span lang="vi">Con ăn cơm chưa?</span>” Read it, understand it, and answer her.
            </span>
            <span className="mt-3 block text-sm font-medium text-coral-ink">
              {state.inbox.completed > 0
                ? `${state.inbox.completed} of ${state.inbox.total} messages answered`
                : `Open ${state.inbox.total} messages, about 2 min each`}{" "}
              →
            </span>
          </Link>

          <section className="mt-6" aria-labelledby="first-words-heading">
            <h2 className="font-display text-xl text-ink" id="first-words-heading">
              First words and greetings
            </h2>
            <p className="mt-1 text-sm text-ink/75">Short lessons you can take alongside the roadmap.</p>
            <ul className="mt-3 divide-y divide-[#e8d9c8] rounded-2xl bg-paper ring-1 ring-[#e8d9c8]">
              {state.firstWords.map(({ lesson, status }) => {
                const open = (status === "available" || status === "completed") && lesson.href;
                const row = (
                  <>
                    <span className="text-ink">{lesson.titleEn}</span>
                    <span className="shrink-0 text-sm text-ink/75">
                      {status === "completed" ? "Done" : open ? `${lesson.durationMin} min` : "Opens later"}
                    </span>
                  </>
                );
                return (
                  <li key={lesson.id}>
                    {open ? (
                      <Link
                        href={lesson.href!}
                        className="flex min-h-[3.25rem] items-center justify-between gap-3 px-4 py-2.5 font-medium"
                      >
                        {row}
                      </Link>
                    ) : (
                      <div className="flex min-h-[3.25rem] items-center justify-between gap-3 bg-soft px-4 py-2.5">
                        {row}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}

function Stage({ stage, next }: { stage: RoadmapStage; next: boolean }) {
  const body = (
    <>
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          stage.done || next ? "bg-coral-deep text-paper" : "bg-ink/10 text-ink/80"
        }`}
        aria-hidden
      >
        {stage.done ? "✓" : stage.order}
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-display text-lg text-ink">{stage.titleEn}</span>{" "}
        <span className="text-sm text-ink/75" lang="vi">
          {stage.titleVi}
        </span>
        <span className="block text-sm text-ink/75">
          {!stage.available
            ? stage.blurbEn
            : stage.completed > 0
              ? `${stage.completed} of ${stage.total} ${stage.unitEn} done`
              : stage.blurbEn}
        </span>
        {next && stage.nextTitleEn ? (
          <span className="mt-1 block text-sm font-medium text-coral-ink">Next: {stage.nextTitleEn} →</span>
        ) : null}
      </span>
    </>
  );
  return (
    <li>
      {stage.href ? (
        <Link
          href={stage.href}
          className={`flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${
            next ? "bg-paper ring-2 ring-coral" : "bg-paper ring-[#e8d9c8]"
          }`}
          aria-current={next ? "step" : undefined}
        >
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-soft px-4 py-3">{body}</div>
      )}
    </li>
  );
}
