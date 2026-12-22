"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlphabetIntro } from "@/components/alphabet/AlphabetIntro";
import { BrandMark } from "@/components/BrandMark";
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
        <BrandMark />
        <p className="mt-10 text-ink/50">Loading alphabet…</p>
      </div>
    );
  }

  const prog = alphabetOverallProgress(state);
  const cont = resolveAlphabetContinue(state);
  const groups = listAlphabetGroups();
  const familiar = new Set(state.placement?.familiarGroupIds ?? []);

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-6">
        <BrandMark />
        <p className="quiet-label mt-3">First structured Vietnamese unit</p>
        <h1 className="mt-1 font-display text-3xl text-ink">Bảng chữ cái · Alphabet</h1>
        <p className="mt-2 text-ink/60">
          Seven short groups · Southern first · ~{groups[0]?.durationMin ?? 3} min each
        </p>
      </header>

      <section className="ami-card px-4 py-5" aria-labelledby="alphabet-continue">
        <p className="quiet-label" id="alphabet-continue">
          Your place
        </p>
        <p className="mt-1 font-display text-xl text-ink">{cont.titleEn}</p>
        <p className="mt-1 text-sm text-ink/55">
          {prog.completed}/{prog.total} groups done
          {state.placement ? " · placement saved (written/listening only)" : ""}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all motion-reduce:transition-none"
            style={{ width: `${prog.pct}%` }}
          />
        </div>
        <Link href={cont.href} className="teacher-btn-primary mt-4 w-full text-center">
          {cont.ctaKind === "resume"
            ? "Resume"
            : cont.ctaKind === "start_next"
              ? "Start next group"
              : "Start Alphabet · 3 min"}
        </Link>
      </section>

      <section className="ami-card mt-4 px-4 py-4">
        <p className="quiet-label">Reference</p>
        <p className="mt-1 font-display text-lg text-ink">29-letter chart</p>
        <p className="mt-1 text-sm text-ink/55">
          Uppercase / lowercase · Listen · letter name vs đánh vần sound. Chart is not the lesson UI.
        </p>
        <Link href="/alphabet/chart" className="teacher-btn-secondary mt-3 w-full text-center">
          Open full chart
        </Link>
      </section>

      <div className="mt-4">
        <AlphabetIntro />
      </div>

      {!state.placement ? (
        <section className="mt-4 px-1">
          <Link
            href="/alphabet/placement"
            className="block text-sm font-medium text-ink/70 underline"
          >
            Already speak some Vietnamese? Check what you know
          </Link>
          <p className="mt-1 text-xs text-ink/45">
            Short written/listening check · no mic · does not claim speaking mastery
          </p>
        </section>
      ) : (
        <p className="mt-4 text-sm text-ink/55">{state.placement.noteEn}</p>
      )}

      <ol className="mt-8 space-y-3">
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
                    {g.polished ? (
                      <span className="ml-2 text-[10px] font-sans font-medium text-coral">
                        Pilot polish
                      </span>
                    ) : (
                      <span className="ml-2 text-[10px] font-sans text-ink/40">Pattern</span>
                    )}
                  </p>
                  <p className="text-xs text-ink/50" lang="vi">
                    {g.titleVi} · {g.letters.join(" ")}
                  </p>
                  <p className="mt-1 text-sm text-ink/60">{g.focusEn}</p>
                  {familiar.has(g.id) && !done ? (
                    <p className="mt-1 text-xs text-ink/45">Familiar from check · review anytime</p>
                  ) : null}
                </div>
                <span className="shrink-0 text-[11px] text-ink/45">
                  {done ? "Done" : reviewable ? "Review" : unlocked ? "Open" : "Soon"}
                </span>
              </div>
              {unlocked || reviewable ? (
                <>
                  <Link
                    href={`/alphabet/g/${g.id}`}
                    className="teacher-btn-secondary mt-3 w-full text-center text-sm"
                  >
                    {done ? "Review group" : g.id === cont.groupId ? "Continue" : "Open group"}
                  </Link>
                  <Link
                    href={`/alphabet/practice/${g.id}`}
                    className="mt-2 block text-center text-sm text-ink/60 underline"
                  >
                    Optional name and sound practice
                  </Link>
                </>
              ) : (
                <p className="mt-2 text-xs text-ink/40">Finish the previous group to unlock.</p>
              )}
            </li>
          );
        })}
      </ol>

      <section className="mt-8 border-t border-[#e0d0bc] pt-6">
        <p className="quiet-label">Optional preview</p>
        <p className="mt-1 font-display text-lg text-ink">Try a lesson · Saigon café</p>
        <p className="mt-1 text-sm text-ink/55">
          Xin chào greeting stays available — Alphabet is the structured start; café is a preview.
        </p>
        <Link href="/learn/u1-l01" className="teacher-btn-secondary mt-3 w-full text-center">
          Try Xin chào · café
        </Link>
      </section>
    </div>
  );
}
