"use client";

import Link from "next/link";
import { useState } from "react";
import { centerCheckpoint } from "@/components/learn/centerCheckpoint";
import {
  checkpointAction,
  checkpointStatus,
  checkpointTitle,
  levelHref,
  MapMarker,
} from "@/components/learn/CheckpointNode";
import { Icon } from "@/components/ui/Icon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Stars } from "@/components/ui/Stars";
import { chapterPages, type Chapter, type ChapterId, type Checkpoint } from "@/lib/learn/adventureMap";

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
  cafe: [106, 646],
  saigon: [102, 898],
  karaoke: [410, 900],
};

/** The path between the stops, for when the artwork is switched off. */
const TRAIL = `M ${STOPS.map((stop) => stop.join(" ")).join(" L ")}`;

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
      <p className="text-sm text-ink/75">
        Chapter {chapter.order} · {chapter.subjectEn}
      </p>
      <p
        className="mt-1.5 flex items-center justify-between gap-2 text-xs text-ink/75"
        data-chapter-progress=""
      >
        {chapter.done ? (
          <span className="pill-green">All {chapter.total} lessons completed</span>
        ) : (
          <>
            <span className="pill-green">
              {chapter.completed} of {chapter.total} lessons completed
            </span>
            <span className="sr-only"> · </span>
            <span>{chapter.remaining} remaining</span>
          </>
        )}
      </p>
      <ProgressBar value={chapter.completed} total={chapter.total} className="mb-3 mt-2" />

      <div>
        {/* The top strip of sky is cropped away. Positions below stay in artwork pixels. */}
        <div className="relative aspect-[512/936] overflow-hidden rounded-2xl border border-rule bg-leaf-soft">
          <div className="absolute inset-x-0 bottom-0 aspect-[1/2]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/journey/map.webp"
              alt=""
              width={887}
              height={1774}
              loading="lazy"
              className="art-only absolute inset-0 h-full w-full object-cover"
            />
            <svg
              viewBox="0 0 512 1024"
              className="plain-only absolute inset-0 h-full w-full"
              fill="none"
              aria-hidden
            >
              <path
                d={TRAIL}
                stroke="#fffdf8"
                strokeWidth="26"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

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
                      c === selected ? "z-10 outline outline-[3px] outline-offset-2 outline-white" : ""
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
        </div>

        <div className="sticky bottom-[calc(var(--tab-bar)+env(safe-area-inset-bottom)+0.5rem)] z-20 mt-2">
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
      className={`absolute z-[5] flex min-h-11 scroll-mb-60 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center ${
        // The longest name. Only this place has room beside it for a wider label.
        chapter.id === "cafe" ? "w-[40%]" : "w-[36%]"
      }`}
      style={at(PLACES[chapter.id])}
      aria-pressed={selected}
      data-chapter={chapter.id}
      onClick={onSelect}
    >
      <span
        className={`block w-full rounded-xl border px-0.5 py-1 text-center leading-tight shadow-soft ${
          selected ? "border-coral bg-paper" : "border-rule bg-paper/95"
        }`}
      >
        <span
          className={`block whitespace-nowrap text-[min(0.8125rem,3.4vw)] font-bold leading-4 ${selected ? "text-coral-ink" : "text-ink"}`}
        >
          {chapter.placeEn}
        </span>
        <span className="flex items-center justify-center gap-0.5 whitespace-nowrap text-[min(0.6875rem,3.1vw)] text-ink/80">
          {stamped ? <Icon name="check" size={12} className="text-leaf" /> : null}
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
  const about = (
    <>
      <span className="block text-xs font-semibold text-coral-ink">{chapter.placeEn}</span>
      <span className="flex items-center gap-1 font-display text-base leading-tight text-ink">
        {checkpointTitle(checkpoint)}
        {state === "coming_soon" ? null : <Icon name="right" size={16} className="shrink-0 text-ink/60" />}
      </span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm leading-snug text-ink/75">
        {stars === null ? null : <Stars count={stars} size={17} />}
        {checkpointStatus(checkpoint, resumeStep)}
      </span>
      {detail ? <span className="block text-sm leading-snug text-ink/75">{detail}</span> : null}
    </>
  );
  return (
    <section
      className="rounded-2xl border border-rule bg-paper px-3.5 py-3 shadow-[0_4px_16px_rgb(48_39_29/0.12)]"
      aria-label="Selected lesson"
    >
      {children}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0" aria-live="polite">
          {state === "coming_soon" ? (
            about
          ) : (
            <Link href={levelHref(checkpoint)} className="block min-h-11" data-level-overview={checkpoint.id}>
              {about}
            </Link>
          )}
        </div>
        {checkpoint.href ? (
          <Link
            href={checkpoint.href}
            className="teacher-btn-primary shrink-0 !px-4"
            data-open-checkpoint={checkpoint.id}
          >
            <Icon name={state === "completed" ? "repeat" : "play"} size={18} />
            {checkpointAction(checkpoint, resumeStep)}
          </Link>
        ) : (
          <span className="shrink-0 pr-2 text-ink/70">
            <Icon name={state === "locked" ? "lock" : "clock"} size={26} />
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
  const arrow = (to: number, name: string, icon: "left" | "right") => (
    <button
      type="button"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-coral-ink disabled:opacity-30"
      aria-label={name}
      disabled={to < 0 || to >= count}
      onClick={() => onChange(to)}
    >
      <Icon name={icon} size={20} />
    </button>
  );
  return (
    <div className="-mx-1 -mt-1.5 mb-1 flex items-center justify-between gap-1 border-b border-rule">
      {arrow(page - 1, "Earlier lessons", "left")}
      <p className="min-w-0 text-center text-sm leading-tight text-ink">
        {title ? <span className="block font-semibold">{title}</span> : null}
        {range}
      </p>
      {arrow(page + 1, "Later lessons", "right")}
    </div>
  );
}
