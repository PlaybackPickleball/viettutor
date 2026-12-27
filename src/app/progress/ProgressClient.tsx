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
import { LocationStamp } from "@/components/learn/LocationStamp";
import { loadAdventureMap, progressText, type Chapter } from "@/lib/learn/adventureMap";
import { loadAdventure } from "@/lib/learn/adventureStamps";
import { buildProgressSummary, type ProgressSummary } from "@/lib/learningSummary";
import { loadPathProgress } from "@/lib/phonics/learningPath";
import { reviewCount } from "@/lib/review/queue";
import { loadViOnboarding } from "@/lib/viOnboarding";

type ProfileState = {
  summary: ProgressSummary;
  xp: number;
  due: number;
  dailyGoal: number | null;
  chapters: Chapter[];
  stamps: ReturnType<typeof loadAdventure>["stamps"];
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
    chapters: loadAdventureMap(),
    stamps: loadAdventure().stamps,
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

      <Passport chapters={state.chapters} stamps={state.stamps} />

      <section className="mt-6" aria-labelledby="progress-heading">
        <h2 className="font-display text-xl text-ink" id="progress-heading">
          What you’ve learned
        </h2>
        <ul className="mt-2 divide-y divide-[#e8d9c8] rounded-2xl bg-paper ring-1 ring-[#e8d9c8]">
          {state.chapters
            .filter((c) => c.id !== "karaoke")
            .map((c) => (
              <Row
                key={c.id}
                href="/learn"
                title={c.subjectEn}
                detail={
                  c.id === "home"
                    ? `${alphabet.lettersDone} of ${alphabet.letters} letters · ${alphabet.groupsDone} of ${alphabet.groups} groups`
                    : progressText(c)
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

function Passport({ chapters, stamps }: Pick<ProfileState, "chapters" | "stamps">) {
  const count = chapters.filter((c) => c.done || stamps[c.id]).length;
  return (
    <details className="group mt-6 rounded-[1.75rem] border border-[#e8d9c8] bg-paper px-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="font-display text-xl text-ink">Journey passport</span>
          <span className="block text-sm text-ink/75">
            {count} of {chapters.length} stamps collected
          </span>
        </span>
        <span className="text-coral-ink group-open:rotate-180" aria-hidden>
          ▾
        </span>
      </summary>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 border-t border-dashed border-[#e0d0bc] py-5">
        {chapters.map((c) => {
          const date = stamps[c.id];
          const earned = c.done || Boolean(date);
          return (
            <li key={c.id} className="text-center">
              <LocationStamp
                chapter={c}
                earned={earned}
                className={`mx-auto w-28 ${earned ? "-rotate-6" : ""}`}
              />
              <p className="mt-2 font-medium text-ink">{c.placeEn}</p>
              <p className="text-sm text-ink/75">
                {date
                  ? `Collected ${new Date(date).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}`
                  : earned
                    ? "Collected"
                    : `${c.completed} of ${c.total} lessons`}
              </p>
            </li>
          );
        })}
      </ul>
    </details>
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
