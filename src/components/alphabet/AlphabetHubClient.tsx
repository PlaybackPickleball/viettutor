"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlphabetIntro } from "@/components/alphabet/AlphabetIntro";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { listAlphabetGroups } from "@/lib/alphabetFoundations/groups";
import {
  alphabetOverallProgress,
  loadAlphabetFoundations,
  resolveAlphabetContinue,
  type AlphabetFoundationsState,
} from "@/lib/alphabetFoundations/progress";
import { browserStore } from "@/lib/experience/store";

export function AlphabetHubClient() {
  const [state, setState] = useState<AlphabetFoundationsState | null>(null);

  useEffect(() => {
    setState(loadAlphabetFoundations(browserStore()));
  }, []);

  if (!state) {
    return (
      <div className="studio-shell scene-wash" role="status">
        <LessonHeader backHref="/learn" backLabel="Learn" title="Alphabet" titleVi="Bảng chữ cái" />
        <p className="mt-10 text-ink/75">Loading alphabet…</p>
      </div>
    );
  }

  const prog = alphabetOverallProgress(state);
  const cont = resolveAlphabetContinue(state);
  const groups = listAlphabetGroups();
  const familiar = new Set(state.placement?.familiarGroupIds ?? []);

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <LessonHeader backHref="/learn" backLabel="Learn" title="Alphabet" titleVi="Bảng chữ cái" />
      <p className="text-ink/80">
        29 letters in {prog.total} short groups, about {groups[0]?.durationMin ?? 3} minutes each.
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
        <div
          className="h-full rounded-full bg-coral transition-all motion-reduce:transition-none"
          style={{ width: `${prog.pct}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-ink/80">
        {prog.completed} of {prog.total} groups done
      </p>
      <Link href="/alphabet/chart" className="teacher-btn-secondary mt-3 w-full text-center">
        See all 29 letters
      </Link>
      {!state.placement ? (
        <Link href="/alphabet/placement" className="text-link mt-1">
          Already know some letters? Check what you know
        </Link>
      ) : null}

      <div className="mt-4">
        <AlphabetIntro />
      </div>

      <ol className="mt-6 space-y-3">
        {groups.map((g, idx) => {
          const gProg = state.groups[g.id];
          const done = Boolean(gProg?.completed);
          const prior = groups.slice(0, idx);
          const priorsDoneOrFamiliar = prior.every(
            (p) => state.groups[p.id]?.completed || familiar.has(p.id),
          );
          const unlocked = done || familiar.has(g.id) || priorsDoneOrFamiliar || idx === 0;
          const reviewable = done || familiar.has(g.id);
          return (
            <li key={g.id} className="ami-card px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg text-ink">
                    {g.order}. {g.titleEn}
                  </p>
                  <p className="text-xs text-ink/75" lang="vi">
                    {g.titleVi} · {g.letters.join(" ")}
                  </p>
                  <p className="mt-1 text-sm text-ink/75">{g.focusEn}</p>
                  {familiar.has(g.id) && !done ? (
                    <p className="mt-1 text-xs text-ink/75">You already know this group</p>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs text-ink/75">
                  {done ? "Done" : reviewable ? "Review" : unlocked ? "Open" : "Opens later"}
                </span>
              </div>
              {unlocked || reviewable ? (
                <>
                  <Link
                    href={`/alphabet/g/${g.id}`}
                    className="teacher-btn-secondary mt-3 w-full text-center text-sm"
                  >
                    {done ? "Review" : "Open"}
                  </Link>
                  <Link href={`/alphabet/practice/${g.id}`} className="text-link w-full">
                    Practice names and sounds (optional)
                  </Link>
                </>
              ) : (
                <p className="mt-2 text-xs text-ink/75">Finish the group before this one first.</p>
              )}
            </li>
          );
        })}
      </ol>

      <LessonAction>
        <Link href={cont.href} className="teacher-btn-primary w-full text-center">
          {cont.ctaKind === "resume" ? "Continue" : prog.completed === prog.total ? "Review" : "Start"}:{" "}
          {cont.titleEn}
        </Link>
      </LessonAction>
    </div>
  );
}
