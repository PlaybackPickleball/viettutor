import type { Checkpoint } from "@/lib/learn/adventureMap";

const CIRCLE: Record<Checkpoint["state"], string> = {
  completed: "bg-[#4a7050] text-paper ring-4 ring-paper",
  current: "bg-coral-deep text-paper ring-4 ring-paper",
  available: "bg-paper text-coral-ink ring-2 ring-coral-deep",
  locked: "bg-[#e6d9c8] text-ink/75 ring-2 ring-[#d3c1aa]",
  coming_soon: "border-2 border-dashed border-[#a58c70] bg-transparent text-ink/75",
};

const ICONS = {
  check: "m6 12.5 4 4 8-9",
  lock: "M7 11h10v8H7zM9 11V8.5a3 3 0 0 1 6 0V11",
  flag: "M7 21V4M7 5h10l-2.5 3.5L17 12H7",
  clock: "M12 7.5V12l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16",
};

function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d={d} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The round marker. The label beside it says the same thing in words. */
export function CheckpointNode({
  checkpoint: { state, kind, number },
  size = "map",
  fresh = false,
}: {
  checkpoint: Checkpoint;
  size?: "map" | "list";
  fresh?: boolean;
}) {
  const big = size === "map";
  const box = big ? (state === "current" ? "h-16 w-16 text-xl" : "h-14 w-14 text-lg") : "h-9 w-9 text-sm";
  const icon =
    state === "completed"
      ? ICONS.check
      : state === "locked"
        ? ICONS.lock
        : state === "coming_soon"
          ? ICONS.clock
          : kind === "quiz"
            ? ICONS.flag
            : null;
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center ${big ? "h-16 w-16" : "h-9 w-9"}`}
      aria-hidden
    >
      {big && state === "current" ? (
        <span className="absolute inset-0 animate-gentlePulse rounded-full bg-coral motion-reduce:hidden" />
      ) : null}
      <span
        className={`relative flex items-center justify-center rounded-full font-display font-semibold ${box} ${CIRCLE[state]} ${
          big && state !== "coming_soon" ? "shadow-soft" : ""
        } ${fresh ? "animate-pop motion-reduce:animate-none" : ""}`}
      >
        {icon ? <Icon d={icon} size={big ? 26 : 18} /> : number}
      </span>
      {/* A quiz stays recognizable once its marker shows a lock or a check. */}
      {kind === "quiz" && icon !== ICONS.flag ? (
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber text-ink ring-2 ring-paper">
          <Icon d={ICONS.flag} size={12} />
        </span>
      ) : null}
    </span>
  );
}

export function checkpointTitle({ kind, number, titleEn }: Checkpoint): string {
  if (number === null) return titleEn;
  return `${number}. ${kind === "quiz" && !/check|quiz/i.test(titleEn) ? "Quiz: " : ""}${titleEn}`;
}

/** What the marker means, in words. */
export function checkpointStatus(
  { state, minutes, number, lockedReason }: Checkpoint,
  resumeStep: string | null,
): string {
  if (state === "completed") return "Completed · Review";
  if (state === "current") {
    if (resumeStep) return `Continue · ${resumeStep}`;
    return `${number === 1 ? "Start here" : "You are here"} · ${minutes} min`;
  }
  if (state === "available") return `Open · ${minutes} min`;
  if (state === "locked") return lockedReason ?? "Opens later";
  return "Coming soon";
}
