import Link from "next/link";
import type { ReactNode } from "react";
import { CheckpointNode, checkpointStatus, checkpointTitle } from "@/components/learn/CheckpointNode";
import { LocationStamp } from "@/components/learn/LocationStamp";
import { progressText, type Chapter, type Checkpoint, type MapSection } from "@/lib/learn/adventureMap";
import type { MapView } from "@/lib/learn/adventureStamps";

type Shared = {
  view: MapView;
  /** Step the current lesson reopens on. */
  resumeStep: string | null;
  /** Checkpoints finished since the last visit. */
  fresh: Set<string>;
  isOpen: (key: string) => boolean;
  onToggle: (key: string) => void;
};
type Props = Shared & { chapter: Chapter; stamped: boolean; last: boolean };

const ROW = 104;
const LEAD = 44;
/** Where markers sit across the path, in percent. Labels take the wider side. */
const WAVE = [15, 27, 85, 73];

export const sectionKey = (chapter: Chapter, section: MapSection) => `${chapter.id}:${section.id}`;

export function AdventureChapter({ chapter, stamped, last, ...shared }: Props) {
  const open = shared.isOpen(chapter.id);
  const map = shared.view === "map";
  const heading = (
    <>
      <span className="block text-sm text-ink/75">
        Chapter {chapter.order} · {chapter.subjectEn}
      </span>
      <span className="font-display text-xl text-ink">{chapter.placeEn}</span>{" "}
      <span className="text-sm text-ink/75" lang="vi">
        {chapter.placeVi}
      </span>
    </>
  );
  const progress = (
    <>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
        <div
          className="h-full rounded-full bg-[#4a7050]"
          style={{ width: `${Math.round((chapter.completed / Math.max(1, chapter.total)) * 100)}%` }}
        />
      </div>
      <p className="mt-1.5 text-sm font-medium text-ink/80">{progressText(chapter)}</p>
    </>
  );
  const toggle = (
    <button
      type="button"
      className="teacher-btn-secondary mt-3 w-full !py-2.5 text-sm"
      aria-expanded={open}
      onClick={() => shared.onToggle(chapter.id)}
    >
      {open ? "Hide" : "Show"} {chapter.total} lessons
      <span className="sr-only"> in {chapter.placeEn}</span>
      <Chevron open={open} />
    </button>
  );
  const body = open ? (
    <>
      {open &&
        chapter.sections.map((section) => (
          <Section key={section.id} chapter={chapter} section={section} {...shared} />
        ))}
      {chapter.more ? (
        <div className={map ? "relative z-10 flex justify-center" : "px-1"}>
          <Link
            href={chapter.more.href}
            className={map ? "text-link rounded-full bg-paper px-4 ring-1 ring-[#e8d9c8]" : "text-link"}
          >
            {chapter.more.label}
          </Link>
        </div>
      ) : null}
    </>
  ) : null;

  if (!map) {
    return (
      <li className="ami-card px-4 py-4" data-chapter={chapter.id}>
        <h2>{heading}</h2>
        {progress}
        {toggle}
        {body}
      </li>
    );
  }
  return (
    <li data-chapter={chapter.id}>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/journey/${chapter.id}.webp`}
          alt=""
          width={720}
          height={598}
          loading={chapter.order === 1 ? "eager" : "lazy"}
          className="journey-art mx-auto h-auto w-full max-w-[22rem]"
        />
        {stamped ? (
          <LocationStamp
            chapter={chapter}
            earned
            className="!absolute right-0 top-2 w-24 -rotate-6 rounded-full bg-paper/80"
          />
        ) : null}
      </div>
      <div className="ami-card relative z-10 -mt-10 px-4 py-4">
        <h2>{heading}</h2>
        {open ? <p className="mt-1 text-sm text-ink/80">{chapter.blurbEn}</p> : null}
        {progress}
        {toggle}
      </div>
      {body}
      {last ? null : <Connector />}
    </li>
  );
}

function Section({ chapter, section, ...shared }: Shared & { chapter: Chapter; section: MapSection }) {
  const key = sectionKey(chapter, section);
  const open = !section.titleEn || shared.isOpen(key);
  const map = shared.view === "map";
  const header = section.titleEn ? (
    <h3 className={map ? "relative z-10 mx-auto w-full max-w-[20rem]" : "mt-2"}>
      <button
        type="button"
        className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left ring-1 ring-[#e0d0bc] ${
          map ? "bg-paper shadow-soft" : "bg-soft"
        }`}
        aria-expanded={open}
        onClick={() => shared.onToggle(key)}
      >
        <span className="min-w-0">
          <span className="block font-medium text-ink">{section.titleEn}</span>
          <span className="block text-sm text-ink/75">
            {section.completed} of {section.total} completed
          </span>
        </span>
        <Chevron open={open} />
      </button>
    </h3>
  ) : null;

  if (!map) {
    return (
      <>
        {header}
        {open ? (
          <ol className="mt-2 divide-y divide-[#e8d9c8]">
            {section.checkpoints.map((c) => (
              <ListRow key={c.id} checkpoint={c} resumeStep={shared.resumeStep} />
            ))}
          </ol>
        ) : null}
      </>
    );
  }
  return (
    <>
      {header ? (
        <>
          <Connector short />
          {header}
        </>
      ) : null}
      {open ? <Path section={section} resumeStep={shared.resumeStep} fresh={shared.fresh} /> : null}
    </>
  );
}

function Path({
  section,
  resumeStep,
  fresh,
}: { section: MapSection } & Pick<Shared, "resumeStep" | "fresh">) {
  const { checkpoints } = section;
  const height = LEAD * 2 + ROW * checkpoints.length;
  const points = [
    { x: 50, y: 0 },
    ...checkpoints.map((_, i) => ({ x: WAVE[i % WAVE.length]!, y: LEAD + ROW * (i + 0.5) })),
    { x: 50, y: height },
  ];
  return (
    <div className="relative" style={{ height }}>
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        aria-hidden
      >
        {points.slice(1).map((to, i) => {
          const from = points[i]!;
          const mid = (from.y + to.y) / 2;
          const d = `M${from.x} ${from.y}C${from.x} ${mid} ${to.x} ${mid} ${to.x} ${to.y}`;
          // The stretch after a finished lesson is filled, up to the next marker.
          const before = checkpoints[i - 1];
          const filled = before ? before.state === "completed" : checkpoints[0]?.state !== "locked";
          return (
            <g key={i} fill="none" strokeLinecap="round">
              <path d={d} stroke="#e3d2bb" strokeWidth="14" vectorEffect="non-scaling-stroke" />
              {filled ? (
                <path
                  d={d}
                  stroke="#8fae88"
                  strokeWidth="7"
                  vectorEffect="non-scaling-stroke"
                  className={
                    before && fresh.has(before.id) ? "animate-fadeIn motion-reduce:animate-none" : ""
                  }
                />
              ) : (
                <path
                  d={d}
                  stroke="#fffaf3"
                  strokeWidth="2.5"
                  strokeDasharray="1 9"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </g>
          );
        })}
      </svg>
      <ol>
        {checkpoints.map((c, i) => {
          const x = WAVE[i % WAVE.length]!;
          const left = x < 50;
          const offset = `calc(${left ? x : 100 - x}% - 2rem)`;
          return (
            <li
              key={c.id}
              className="absolute inset-x-0 flex items-center"
              style={{ top: LEAD + ROW * i, height: ROW }}
            >
              <Opener
                checkpoint={c}
                className={`flex min-h-16 w-full items-center gap-2 ${left ? "" : "flex-row-reverse"}`}
                style={left ? { paddingLeft: offset } : { paddingRight: offset }}
              >
                <CheckpointNode checkpoint={c} fresh={fresh.has(c.id)} />
                <Label checkpoint={c} resumeStep={resumeStep} align={left ? "left" : "right"} />
              </Opener>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Label({
  checkpoint,
  resumeStep,
  align,
}: {
  checkpoint: Checkpoint;
  resumeStep: string | null;
  align: "left" | "right";
}) {
  const current = checkpoint.state === "current";
  const quiet = checkpoint.state === "locked" || checkpoint.state === "coming_soon";
  return (
    <span
      className={`min-w-0 rounded-2xl px-3 py-1.5 leading-snug ${align === "right" ? "text-right" : ""} ${
        current ? "bg-paper shadow-soft ring-2 ring-coral-deep" : quiet ? "" : "bg-paper/80"
      }`}
    >
      <span className={`block ${quiet ? "text-ink/80" : "font-medium text-ink"}`}>
        {checkpointTitle(checkpoint)}
      </span>
      <Status checkpoint={checkpoint} resumeStep={resumeStep} />
    </span>
  );
}

function Status({ checkpoint, resumeStep }: { checkpoint: Checkpoint; resumeStep: string | null }) {
  return (
    <>
      <span
        className={`block text-sm ${checkpoint.state === "current" ? "font-medium text-coral-ink" : "text-ink/75"}`}
      >
        {checkpointStatus(checkpoint, resumeStep)}
      </span>
      {checkpoint.detail ? <span className="block text-sm text-ink/75">{checkpoint.detail}</span> : null}
    </>
  );
}

function ListRow({ checkpoint, resumeStep }: { checkpoint: Checkpoint; resumeStep: string | null }) {
  return (
    <li>
      <Opener checkpoint={checkpoint} className="flex min-h-[3.5rem] items-center gap-3 py-2">
        <CheckpointNode checkpoint={checkpoint} size="list" />
        <span className="min-w-0 leading-snug">
          <span className="block font-medium text-ink">{checkpointTitle(checkpoint)}</span>
          <Status checkpoint={checkpoint} resumeStep={resumeStep} />
        </span>
      </Opener>
    </li>
  );
}

function Opener({
  checkpoint,
  className,
  style,
  children,
}: {
  checkpoint: Checkpoint;
  className: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  const data = { "data-checkpoint": checkpoint.id, "data-state": checkpoint.state };
  if (!checkpoint.href) {
    return (
      <div className={className} style={style} {...data}>
        {children}
      </div>
    );
  }
  return (
    <Link
      href={checkpoint.href}
      prefetch={checkpoint.state === "current"}
      className={className}
      style={style}
      aria-current={checkpoint.state === "current" ? "step" : undefined}
      {...data}
    >
      {children}
    </Link>
  );
}

function Connector({ short = false }: { short?: boolean }) {
  return (
    <svg
      className={`mx-auto block w-16 ${short ? "h-7" : "h-16"}`}
      viewBox="0 0 64 64"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden
    >
      <path
        d={short ? "M32 0V64" : "M32 0C32 20 50 20 50 32S32 46 32 64"}
        stroke="#e3d2bb"
        strokeWidth="14"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={short ? "M32 0V64" : "M32 0C32 20 50 20 50 32S32 46 32 64"}
        stroke="#fffaf3"
        strokeWidth="2.5"
        strokeDasharray="1 9"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 text-coral-ink ${open ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path
        d="m6 9 6 6 6-6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
