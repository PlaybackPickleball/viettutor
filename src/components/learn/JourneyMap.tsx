"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { centerCheckpoint } from "@/components/learn/centerCheckpoint";
import {
  checkpointStatus,
  checkpointTitle,
  MapIcon,
  MapMarker,
  Stars,
} from "@/components/learn/CheckpointNode";
import {
  chapterPages,
  progressText,
  type Chapter,
  type ChapterId,
  type Checkpoint,
} from "@/lib/learn/adventureMap";

/** Marker centers on the drawn path, in pixels of the 512 by 1024 artwork. */
const STOPS = [
  [408, 290],
  [320, 326],
  [226, 358],
  [276, 442],
  [192, 498],
  [208, 578],
  [252, 652],
  [172, 716],
] as const;

const PLACES: Record<ChapterId, readonly [number, number]> = {
  home: [104, 208],
  lotus: [96, 404],
  market: [416, 524],
  cafe: [96, 640],
  saigon: [102, 898],
  karaoke: [410, 900],
};

const at = ([x, y]: readonly [number, number]) => ({
  left: `${(x / 512) * 100}%`,
  top: `${(y / 1024) * 100}%`,
});

type Props = {
  chapters: Chapter[];
  stamped: Set<string>;
  resumeStep: string | null;
  /** Checkpoints finished since the last visit. */
  fresh: Set<string>;
};
type Shown = { chapterId: ChapterId; page: number; checkpointId: string };

/** Opens a page of a chapter on the lesson that matters most there. */
function showPage(chapter: Chapter, page?: number): Shown {
  const pages = chapterPages(chapter);
  const pick = (from: Checkpoint[]) =>
    from.find((c) => c.state === "current") ?? from.find((c) => c.state === "available") ?? from[0]!;
  const target =
    page === undefined ? pick(pages.flatMap((p) => p.checkpoints)) : pick(pages[page]!.checkpoints);
  return {
    chapterId: chapter.id,
    page: page ?? pages.findIndex((p) => p.checkpoints.includes(target)),
    checkpointId: target.id,
  };
}

export function JourneyMap({ chapters, stamped, resumeStep, fresh }: Props) {
  const [shown, setShown] = useState<Shown>(() =>
    showPage(
      chapters.find((c) => c.sections.some((s) => s.checkpoints.some((p) => p.state === "current"))) ??
        chapters[0]!,
    ),
  );
  const chapter = chapters.find((c) => c.id === shown.chapterId)!;
  const pages = chapterPages(chapter);
  const page = pages[shown.page]!;
  const selected = page.checkpoints.find((c) => c.id === shown.checkpointId) ?? page.checkpoints[0]!;

  /** Lessons can sit far from the control that brought them up, so follow them. */
  function go(next: Shown) {
    setShown(next);
    requestAnimationFrame(() =>
      centerCheckpoint(`[data-checkpoint="${next.checkpointId}"]`, { smooth: true }),
    );
  }

  return (
    <>
      <div className="-mx-5 border-y-2 border-ink bg-[#9fc34f]">
        <div className="relative aspect-[1/2]">
          <Image
            src="/journey/map.webp"
            alt=""
            fill
            priority
            className="object-cover"
            sizes="(max-width: 512px) 100vw, 512px"
          />
          <Banner chapter={chapter} />

          <ul aria-label="Chapters">
            {chapters.map((c) => (
              <li key={c.id}>
                <Place
                  chapter={c}
                  stamped={stamped.has(c.id)}
                  selected={c.id === chapter.id}
                  onSelect={() => go(showPage(c))}
                />
              </li>
            ))}
          </ul>

          <ol aria-label={`Lessons in ${chapter.placeEn}`}>
            {page.checkpoints.map((c, i) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`absolute aspect-square w-[15%] min-w-[3.25rem] scroll-mb-60 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                    c === selected ? "z-10 outline outline-[3px] outline-offset-2 outline-amber" : ""
                  }`}
                  style={at(STOPS[i]!)}
                  aria-pressed={c === selected}
                  aria-current={c.state === "current" ? "step" : undefined}
                  aria-label={`${checkpointTitle(c)}. ${checkpointStatus(c, resumeStep)}`}
                  data-checkpoint={c.id}
                  data-state={c.state}
                  onClick={() => setShown({ ...shown, checkpointId: c.id })}
                >
                  <MapMarker checkpoint={c} fresh={fresh.has(c.id)} />
                </button>
              </li>
            ))}
          </ol>
        </div>

        {/* The grass runs on below the art so the lowest places can scroll clear of this card. */}
        <div className="sticky bottom-[calc(var(--tab-bar)+env(safe-area-inset-bottom)+0.5rem)] z-20 mx-2 mb-2 mt-1">
          <LessonCard chapter={chapter} checkpoint={selected} resumeStep={resumeStep}>
            {pages.length > 1 ? (
              <Pager
                title={page.sectionTitle}
                range={lessonRange(page.checkpoints)}
                page={shown.page}
                count={pages.length}
                onChange={(next) => go(showPage(chapter, next))}
              />
            ) : null}
          </LessonCard>
        </div>
      </div>
      {chapter.more ? (
        <Link href={chapter.more.href} className="text-link mt-2 self-center">
          {chapter.more.label}
        </Link>
      ) : null}
    </>
  );
}

function lessonRange(checkpoints: Checkpoint[]): string {
  const numbers = checkpoints.flatMap((c) => c.number ?? []);
  return numbers.length > 0 ? `Lessons ${numbers[0]}–${numbers.at(-1)}` : "Coming soon";
}

function Banner({ chapter }: { chapter: Chapter }) {
  return (
    <div className="absolute inset-x-[9%] top-[1.2%] px-5 pb-3 pt-2 text-center">
      <svg
        className="absolute inset-0 h-full w-full overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          d="M1 6 12 3 24 7 40 2 58 6 74 1 88 6 99 3 97 24 100 42 97 60 99 78 96 97 80 94 62 99 45 95 28 99 12 95 3 98 4 78 0 58 3 38Z"
          fill="#fffaea"
          stroke="#2b1d16"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="relative">
        <h1 className="font-display text-3xl font-extrabold leading-none text-ink">
          <span className="sr-only">Learn: </span>Your Journey
        </h1>
        <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-ink bg-soft">
          <div
            className="h-full bg-coral-deep"
            style={{ width: `${Math.round((chapter.completed / Math.max(1, chapter.total)) * 100)}%` }}
          />
        </div>
        <p className="mt-1 text-xs font-semibold text-ink" data-chapter-progress="">
          {progressText(chapter)}
        </p>
      </div>
    </div>
  );
}

function Place({
  chapter,
  stamped,
  selected,
  onSelect,
}: {
  chapter: Chapter;
  stamped: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className="absolute z-[5] flex min-h-11 w-[36%] scroll-mb-60 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center"
      style={at(PLACES[chapter.id])}
      aria-pressed={selected}
      data-chapter={chapter.id}
      onClick={onSelect}
    >
      {selected ? (
        <span className="relative z-10 -mb-1.5 -rotate-3 rounded-md border-2 border-ink bg-coral-deep px-2.5 font-display text-sm font-bold leading-5 text-paper">
          Chapter {chapter.order}
        </span>
      ) : null}
      <span
        className={`block w-full rounded-2xl border-2 border-ink px-1.5 pb-1 pt-1.5 text-center leading-tight ${selected ? "bg-paper" : "bg-paper/95"}`}
      >
        <span className="block font-display whitespace-nowrap text-sm font-bold leading-4 text-ink">
          {chapter.placeEn}
        </span>
        <span className="flex items-center justify-center gap-1 whitespace-nowrap text-xs font-medium text-ink/85">
          {stamped ? (
            <span className="text-[#2f7a3b]">
              <MapIcon name="check" size={13} />
            </span>
          ) : null}
          {chapter.tagEn} · {chapter.completed}/{chapter.total}
          <span className="sr-only"> lessons completed</span>
        </span>
      </span>
    </button>
  );
}

function LessonCard({
  chapter,
  checkpoint,
  resumeStep,
  children,
}: {
  chapter: Chapter;
  checkpoint: Checkpoint;
  resumeStep: string | null;
  children: React.ReactNode;
}) {
  const { state, stars, detail } = checkpoint;
  const action =
    state === "completed" ? "Play again" : state === "current" && resumeStep ? "Continue" : "Start";
  return (
    <section className="rounded-3xl border-2 border-ink bg-paper px-3 py-2.5" aria-label="Selected lesson">
      {children}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0" aria-live="polite">
          <p className="text-xs font-semibold text-coral-ink">{chapter.placeEn}</p>
          <p className="font-display text-lg font-bold leading-tight text-ink">
            {checkpointTitle(checkpoint)}
          </p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm leading-snug text-ink/85">
            {stars === null ? null : <Stars count={stars} size={20} />}
            {checkpointStatus(checkpoint, resumeStep)}
          </p>
          {detail ? <p className="text-sm leading-snug text-ink/75">{detail}</p> : null}
        </div>
        {checkpoint.href ? (
          <Link
            href={checkpoint.href}
            className="teacher-btn-primary shrink-0 !px-4"
            data-open-checkpoint={checkpoint.id}
          >
            <svg width="14" height="16" viewBox="0 0 14 16" fill="currentColor" aria-hidden>
              <path d="M1 1.5v13L13 8z" />
            </svg>
            {action}
          </Link>
        ) : (
          <span className="shrink-0 pr-2 text-ink/70">
            <MapIcon name={state === "locked" ? "lock" : "clock"} size={30} />
          </span>
        )}
      </div>
    </section>
  );
}

function Pager({
  title,
  range,
  page,
  count,
  onChange,
}: {
  title: string | null;
  range: string;
  page: number;
  count: number;
  onChange: (page: number) => void;
}) {
  const arrow = (to: number, name: string, d: string) => (
    <button
      type="button"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-coral-ink disabled:opacity-30"
      aria-label={name}
      disabled={to < 0 || to >= count}
      onClick={() => onChange(to)}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d={d} stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
  return (
    <div className="-mx-1 -mt-1.5 mb-1 flex items-center justify-between gap-1 border-b border-rule">
      {arrow(page - 1, "Earlier lessons", "m15 5-7 7 7 7")}
      <p className="min-w-0 text-center text-sm leading-tight text-ink">
        {title ? <span className="block font-semibold">{title}</span> : null}
        {range}
      </p>
      {arrow(page + 1, "Later lessons", "m9 5 7 7-7 7")}
    </div>
  );
}
