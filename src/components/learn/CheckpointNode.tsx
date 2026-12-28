import type { Checkpoint } from "@/lib/learn/adventureMap";

const ICONS = {
  check: "m6 12.5 4 4 8-9",
  lock: "M7 11h10v8H7zM9 11V8.5a3 3 0 0 1 6 0V11",
  flag: "M7 21V4M7 5h10l-2.5 3.5L17 12H7",
  clock: "M12 7.5V12l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16",
};

export function MapIcon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d={ICONS[name]}
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex" aria-hidden>
      {[1, 2, 3].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 24 24">
          <path
            d="m12 2.5 2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8z"
            className={n <= count ? "fill-amber" : "fill-paper"}
            stroke="#2b1d16"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}

const Check = ({ className = "" }: { className?: string }) => (
  <span
    className={`flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink bg-[#3f8f4a] text-paper ${className}`}
  >
    <MapIcon name="check" size={12} />
  </span>
);

const FILL: Record<Checkpoint["state"], string> = {
  completed: "bg-paper text-ink",
  current: "bg-coral-deep text-paper",
  available: "bg-paper text-ink",
  locked: "bg-[#eadcc0] text-ink/80",
  coming_soon: "border-dashed bg-paper/80 text-ink/80",
};

/** The marker on the path. Its button and the card below say the same thing in words. */
export function MapMarker({ checkpoint, fresh }: { checkpoint: Checkpoint; fresh: boolean }) {
  const { state, kind, number, stars } = checkpoint;
  const pop = fresh ? "animate-pop motion-reduce:animate-none" : "";
  const badge = state === "completed" ? <Check className="absolute -right-0.5 -top-0.5" /> : null;

  if (kind === "quiz") {
    const fill = state === "locked" ? "#eadcc0" : "#cf3b30";
    return (
      <span className={`relative block h-full w-full ${pop}`} aria-hidden>
        <svg viewBox="0 0 80 80" className="absolute inset-0 h-full w-full overflow-visible">
          <path d="M9 76V6" stroke="#2b1d16" strokeWidth="8" strokeLinecap="round" />
          <path d="M9 76V6" stroke="#b9773a" strokeWidth="4" strokeLinecap="round" />
          <path
            d="M11 10C34 2 54 22 84 12L74 32L84 54C54 62 34 42 11 52Z"
            fill={fill}
            stroke="#2b1d16"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
        <span
          className={`absolute inset-x-0 top-[18%] flex h-[40%] items-center justify-center gap-0.5 pl-2 font-display text-sm font-bold leading-none ${
            state === "locked" ? "text-ink" : "text-paper"
          }`}
        >
          Quiz
          {state === "locked" ? <MapIcon name="lock" size={14} /> : null}
        </span>
        {badge}
      </span>
    );
  }

  return (
    <span className={`relative block h-full w-full ${pop}`} aria-hidden>
      {state === "current" ? (
        <span className="absolute inset-0 animate-gentlePulse rounded-full bg-coral motion-reduce:hidden" />
      ) : null}
      <span
        className={`relative flex h-full w-full flex-col items-center justify-center rounded-full border-2 border-ink ${FILL[state]}`}
      >
        {number === null ? (
          <MapIcon name="clock" size={24} />
        ) : (
          <span className="font-display text-2xl font-extrabold leading-[0.95]">{number}</span>
        )}
        {state === "locked" ? <MapIcon name="lock" size={16} /> : null}
        {stars === null ? null : <Stars count={stars} />}
      </span>
      {badge}
    </span>
  );
}

/** The small marker in the list. */
export function ListMarker({ checkpoint: { state, kind, number } }: { checkpoint: Checkpoint }) {
  if (state === "completed") {
    return (
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-[#3f8f4a] text-paper"
        aria-hidden
      >
        <MapIcon name="check" />
      </span>
    );
  }
  const icon =
    state === "locked" ? "lock" : state === "coming_soon" ? "clock" : kind === "quiz" ? "flag" : null;
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display font-bold ${FILL[state]}`}
      aria-hidden
    >
      {icon ? <MapIcon name={icon} /> : number}
    </span>
  );
}

export function checkpointTitle({ kind, number, titleEn }: Checkpoint): string {
  if (number === null) return titleEn;
  return `${number}. ${kind === "quiz" && !/check|quiz/i.test(titleEn) ? "Quiz: " : ""}${titleEn}`;
}

/** What the marker means, in words. */
export function checkpointStatus(
  { state, minutes, number, lockedReason, stars }: Checkpoint,
  resumeStep: string | null,
): string {
  if (state === "completed") return stars === null ? "Completed" : `Completed · ${stars} of 3 stars`;
  if (state === "current") {
    if (resumeStep) return `Continue · ${resumeStep}`;
    return `${number === 1 ? "Start here" : "You are here"} · ${minutes} min`;
  }
  if (state === "available") return `Open · ${minutes} min`;
  if (state === "locked") return lockedReason ?? "Opens later";
  return "Coming soon";
}
