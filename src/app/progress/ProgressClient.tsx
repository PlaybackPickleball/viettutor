"use client";

import { useState } from "react";
import { TopBar } from "@/components/nav/TopBar";
import { HeroArt } from "@/components/ui/HeroArt";
import { Icon } from "@/components/ui/Icon";
import { LinkRow, RowList } from "@/components/ui/ListRow";
import { useOnShow } from "@/hooks/useOnShow";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { listJourneyAchievements, type JourneyAchievement } from "@/lib/journey/achievements";
import { LocationStamp } from "@/components/learn/LocationStamp";
import { chapterCheckpoints, loadAdventureMap, type Chapter } from "@/lib/learn/adventureMap";
import { loadAdventure } from "@/lib/learn/adventureStamps";
import { buildProgressSummary, type ProgressSummary } from "@/lib/learningSummary";
import { loadPathProgress } from "@/lib/phonics/learningPath";
import { reviewCount } from "@/lib/review/queue";
import { loadViOnboarding } from "@/lib/viOnboarding";

type ProfileState = {
  summary: ProgressSummary;
  xp: number;
  stars: number;
  due: number;
  dailyGoal: number | null;
  chapters: Chapter[];
  stamps: ReturnType<typeof loadAdventure>["stamps"];
  achievements: JourneyAchievement[];
};

function readProfile(): ProfileState {
  const chapters = loadAdventureMap();
  return {
    summary: buildProgressSummary(),
    xp: loadPathProgress().xp,
    stars: chapters.flatMap(chapterCheckpoints).reduce((n, c) => n + (c.stars ?? 0), 0),
    due: reviewCount(),
    dailyGoal: loadViOnboarding().dailyMinutes ?? null,
    chapters,
    stamps: loadAdventure().stamps,
    achievements: listJourneyAchievements(),
  };
}

export function ProgressClient() {
  const [state, setState] = useState<ProfileState | null>(null);
  usePracticeClock(true);
  useOnShow(() => setState(readProfile()));

  return (
    <div className="studio-shell">
      <TopBar backHref="/" backLabel="Home" title="Your passport" />
      <HeroArt scene="passport" size="short" className="mt-4" />
      {!state ? <p className="mt-4 text-ink/75">Loading…</p> : <ProfileBody state={state} />}
    </div>
  );
}

function ProfileBody({ state }: { state: ProfileState }) {
  const { summary } = state;
  const earned = state.achievements.filter((a) => a.earned);
  const lessonsDone = state.chapters.reduce((n, c) => n + c.completed, 0);
  return (
    <>
      <section className="mt-4 grid grid-cols-2 gap-2.5" aria-label="Streak, stars, time and XP">
        <Stat
          value={String(summary.streakDays)}
          label={summary.streakDays === 1 ? "day in a row" : "days in a row"}
        />
        <Stat value={String(state.stars)} label={state.stars === 1 ? "star" : "stars"} />
        <Stat
          value={`${summary.minutesToday} min`}
          label={state.dailyGoal != null ? `today, goal ${state.dailyGoal}` : "today"}
        />
        <Stat value={String(state.xp)} label="XP" />
      </section>

      <ChapterStamps chapters={state.chapters} stamps={state.stamps} />

      <RowList className="mt-5">
        <LinkRow
          href="/learn"
          icon="learn"
          title="Learning journey"
          detail={`${lessonsDone} lesson${lessonsDone === 1 ? "" : "s"} completed`}
        />
        <LinkRow
          href="/danh-van/review"
          icon="repeat"
          title="Review"
          detail={
            state.due > 0 ? `${state.due} item${state.due === 1 ? "" : "s"} ready` : "Nothing due right now"
          }
        />
        <LinkRow href="/vocab" icon="star" title="Saved words" detail={`${summary.vocab.wordsSaved} saved`} />
        <LinkRow
          href="/keyboard?from=/profile"
          icon="write"
          title="Set up Vietnamese typing"
          detail="Type ă, đ and tone marks on your phone"
        />
        <LinkRow
          href="/settings"
          icon="settings"
          title="Settings"
          detail="Text size, sound, motion and privacy"
        />
        <LinkRow
          href="/settings#learning-path"
          icon="flag"
          title="Switch learning path"
          detail="Alphabet first or family messages"
        />
      </RowList>

      <section className="mt-5" aria-label="Last 7 days of practice">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-base text-ink">Last 7 days</h2>
          <p className="text-sm text-ink/75">{summary.daysPracticedLast7} of 7 days</p>
        </div>
        <ul className="mt-2 flex items-end justify-between gap-1.5">
          {summary.last7Days.map((day) => (
            <li key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
              <span
                className={`block h-8 w-full max-w-[2rem] rounded-md ${day.practiced ? "bg-leaf" : "bg-[#e8e0d4]"}`}
                role="img"
                aria-label={day.practiced ? `Practiced on ${day.date}` : `No practice on ${day.date}`}
              />
              <span className="text-xs text-ink/75">{day.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-5" aria-label="Achievements">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-base text-ink">Achievements</h2>
          <p className="text-sm text-ink/75">
            {earned.length} of {state.achievements.length}
          </p>
        </div>
        <ul className="mt-2 space-y-1.5">
          {state.achievements.map((a) => (
            <li
              key={a.id}
              className={`rounded-2xl px-4 py-2.5 ${a.earned ? "bg-leaf-soft" : "bg-[#f1eee8]"}`}
            >
              <p className="font-medium text-ink">
                {a.titleEn}
                {a.earned ? <span className="text-leaf-ink"> · earned</span> : null}
              </p>
              <p className="text-sm text-ink/75">{a.blurb}</p>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-5 text-sm text-ink/75">Your progress is saved on this device.</p>
    </>
  );
}

function ChapterStamps({ chapters, stamps }: Pick<ProfileState, "chapters" | "stamps">) {
  const collected = chapters.filter((c) => c.done || stamps[c.id]);
  const next = chapters.find((c) => !collected.includes(c));
  return (
    <section className="mt-5" aria-labelledby="stamps-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-base text-ink" id="stamps-heading">
          Chapter stamps
        </h2>
        <p className="text-sm text-ink/75">
          {collected.length} of {chapters.length} stamps collected
        </p>
      </div>
      <ul className="mt-2 grid grid-cols-3 gap-2.5">
        {collected.map((c) => (
          <li key={c.id} className="ami-card px-1.5 py-2.5 text-center">
            <LocationStamp chapter={c} earned className="mx-auto w-20 -rotate-6" />
            <p className="mt-1.5 text-xs font-semibold text-ink">{c.placeEn}</p>
            {stamps[c.id] ? (
              <p className="text-[0.6875rem] text-ink/75">
                {new Date(stamps[c.id]!).toLocaleDateString("en", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            ) : null}
          </li>
        ))}
        {next ? (
          <li className="flex min-h-[7rem] flex-col items-center justify-center rounded-2xl border border-dashed border-[#cfc4b4] bg-[#f1eee8] px-1.5 py-2.5 text-center">
            <Icon name="lock" className="text-ink/60" />
            <p className="mt-1.5 text-xs font-semibold text-ink">Next: {next.placeEn}</p>
            <p className="text-[0.6875rem] text-ink/75">
              {next.completed} of {next.total} lessons
            </p>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="ami-card px-4 py-3">
      <p className="font-display text-lg leading-tight text-ink">{value}</p>
      <p className="text-xs text-ink/75">{label}</p>
    </div>
  );
}
