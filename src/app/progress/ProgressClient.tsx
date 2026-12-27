"use client";

import Link from "next/link";
import { useState } from "react";
import { BackLink } from "@/components/nav/BackLink";
import { useOnShow } from "@/hooks/useOnShow";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { listAlphabetGroups } from "@/lib/alphabetFoundations/groups";
import { loadAlphabetFoundations } from "@/lib/alphabetFoundations/progress";
import { browserStore } from "@/lib/experience/store";
import { listJourneyAchievements, type JourneyAchievement } from "@/lib/journey/achievements";
import { loadRoadmap, type RoadmapStage } from "@/lib/learn/roadmap";
import { buildProgressSummary, type ProgressSummary } from "@/lib/learningSummary";
import { loadPathProgress } from "@/lib/phonics/learningPath";
import { reviewCount } from "@/lib/review/queue";
import { loadViOnboarding } from "@/lib/viOnboarding";

type ProfileState = {
  summary: ProgressSummary;
  xp: number;
  due: number;
  dailyGoal: number | null;
  stages: RoadmapStage[];
  alphabet: { groups: number; groupsDone: number; letters: number; lettersDone: number };
  achievements: JourneyAchievement[];
};

function readProfile(): ProfileState {
  const alphabet = loadAlphabetFoundations(browserStore());
  const groups = listAlphabetGroups();
  const done = groups.filter((g) => alphabet.groups[g.id]?.completed);
  const countLetters = (list: typeof groups) => list.reduce((n, g) => n + g.letters.length, 0);
  return {
    summary: buildProgressSummary(),
    xp: loadPathProgress().xp,
    due: reviewCount(),
    dailyGoal: loadViOnboarding().dailyMinutes ?? null,
    stages: loadRoadmap(),
    alphabet: {
      groups: groups.length,
      groupsDone: done.length,
      letters: countLetters(groups),
      lettersDone: countLetters(done),
    },
    achievements: listJourneyAchievements(),
  };
}

export function ProgressClient({ heading = "Progress" }: { heading?: string }) {
  const [state, setState] = useState<ProfileState | null>(null);
  usePracticeClock(true);
  useOnShow(() => setState(readProfile()));

  return (
    <div className="studio-shell scene-wash">
      <header className="mb-4">
        <BackLink href="/" label="Home" />
        <h1 className="mt-2 font-display text-3xl text-ink">{heading}</h1>
      </header>

      {!state ? <p className="text-ink/75">Loading…</p> : <ProfileBody state={state} />}
    </div>
  );
}

function ProfileBody({ state }: { state: ProfileState }) {
  const { summary, alphabet } = state;
  const earned = state.achievements.filter((a) => a.earned);
  return (
    <>
      <section className="grid grid-cols-3 gap-3" aria-label="Streak, XP, and time">
        <Stat
          value={String(summary.streakDays)}
          label={summary.streakDays === 1 ? "day in a row" : "days in a row"}
        />
        <Stat value={String(state.xp)} label="XP" />
        <Stat
          value={`${summary.minutesToday} min`}
          label={state.dailyGoal != null ? `today, goal ${state.dailyGoal}` : "today"}
        />
      </section>

      <ul className="mt-4 divide-y divide-[#e8d9c8] rounded-2xl bg-paper ring-1 ring-[#e8d9c8]">
        <Row href="/settings" title="Settings" detail="Text size and sound effects" />
        <li>
          <Link
            href="/keyboard?from=/profile"
            data-keyboard-guide-entry=""
            className="flex min-h-[3.25rem] items-center justify-between gap-3 px-4 py-2.5"
          >
            <RowText title="Set up Vietnamese typing" detail="Type ă, đ and tone marks on your phone" />
          </Link>
        </li>
        <Row href="/vocab" title="Saved words" detail={`${summary.vocab.wordsSaved} saved`} />
        <Row
          href="/danh-van/review"
          title="Review"
          detail={
            state.due > 0 ? `${state.due} item${state.due === 1 ? "" : "s"} ready` : "Nothing due right now"
          }
        />
      </ul>

      <section className="mt-6" aria-labelledby="progress-heading">
        <h2 className="font-display text-xl text-ink" id="progress-heading">
          What you’ve learned
        </h2>
        <ul className="mt-2 divide-y divide-[#e8d9c8] rounded-2xl bg-paper ring-1 ring-[#e8d9c8]">
          {state.stages
            .filter((stage) => stage.available && stage.href)
            .map((stage) => (
              <Row
                key={stage.id}
                href={stage.href!}
                title={stage.titleEn}
                detail={
                  stage.id === "alphabet"
                    ? `${alphabet.lettersDone} of ${alphabet.letters} letters · ${alphabet.groupsDone} of ${alphabet.groups} groups`
                    : `${stage.completed} of ${stage.total} ${stage.unitEn}`
                }
              />
            ))}
          <Row
            href="/sing"
            title="Karaoke"
            detail={`${summary.sing.songsTouched} song${summary.sing.songsTouched === 1 ? "" : "s"} practiced · ${summary.learnLyrics.sentencesCompleted} of ${summary.learnLyrics.sentencesTotal} lyric lines learned`}
          />
        </ul>
      </section>

      <section className="mt-6" aria-label="Last 7 days of practice">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-xl text-ink">Last 7 days</h2>
          <p className="text-sm text-ink/75">{summary.daysPracticedLast7} of 7 days</p>
        </div>
        <ul className="mt-2 flex items-end justify-between gap-1.5">
          {summary.last7Days.map((day) => (
            <li key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
              <span
                className={`block h-8 w-full max-w-[2rem] rounded-md ${day.practiced ? "bg-coral" : "bg-ink/10"}`}
                role="img"
                aria-label={day.practiced ? `Practiced on ${day.date}` : `No practice on ${day.date}`}
              />
              <span className="text-xs text-ink/75">{day.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6" aria-label="Achievements">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-xl text-ink">Achievements</h2>
          <p className="text-sm text-ink/75">
            {earned.length} of {state.achievements.length}
          </p>
        </div>
        <ul className="mt-2 space-y-1.5">
          {state.achievements.map((a) => (
            <li key={a.id} className={`rounded-2xl px-4 py-2.5 ${a.earned ? "bg-coral/10" : "bg-soft"}`}>
              <p className="font-medium text-ink">
                {a.titleEn}
                {a.earned ? <span className="text-coral-ink"> · earned</span> : null}
              </p>
              <p className="text-sm text-ink/75">{a.blurb}</p>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-6 text-sm text-ink/75">Your progress is saved on this device.</p>
    </>
  );
}

function RowText({ title, detail }: { title: string; detail: string }) {
  return (
    <>
      <span>
        <span className="font-medium text-ink">{title}</span>
        <span className="block text-sm text-ink/75">{detail}</span>
      </span>
      <span className="text-coral-ink" aria-hidden>
        →
      </span>
    </>
  );
}

function Row({ href, title, detail }: { href: string; title: string; detail: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-[3.25rem] items-center justify-between gap-3 px-4 py-2.5">
        <RowText title={title} detail={detail} />
      </Link>
    </li>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="ami-card px-2 py-4 text-center">
      <p className="font-display text-xl text-ink">{value}</p>
      <p className="mt-1 text-xs text-ink/75">{label}</p>
    </div>
  );
}
