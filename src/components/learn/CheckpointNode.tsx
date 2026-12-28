import { Icon, type IconName } from "@/components/ui/Icon";
import { Stars } from "@/components/ui/Stars";
import type { Checkpoint } from "@/lib/learn/adventureMap";

const FILL: Record<Checkpoint["state"], string> = {
  completed: "border-rule bg-paper text-ink",
  current: "border-white bg-coral text-white",
  available: "border-coral bg-paper text-coral-ink",
  locked: "border-rule bg-[#ece8e0] text-ink/75",
  coming_soon: "border-dashed border-ink/40 bg-paper text-ink/75",
};

/** The marker on the path. Its button and the card below say the same thing in words. */
export function MapMarker({ checkpoint, fresh }: { checkpoint: Checkpoint; fresh: boolean }) {
  const { state, kind, number, stars } = checkpoint;
  return (
    <span className={`relative block h-full w-full ${fresh ? "animate-pop" : ""}`} aria-hidden>
      {state === "current" ? (
        <span className="motion-only absolute inset-0 animate-gentlePulse rounded-full bg-coral" />
      ) : null}
      <span
        className={`relative flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-full border-2 shadow-[0_2px_6px_rgb(48_39_29/0.25)] ${FILL[state]}`}
      >
        {number === null ? (
          <Icon name="clock" size={22} />
        ) : kind === "quiz" ? (
          <Icon name="flag" size={20} />
        ) : (
          <span className="text-lg font-bold leading-none">{number}</span>
        )}
        {state === "locked" ? <Icon name="lock" size={13} /> : null}
        {state !== "completed" ? null : stars === null ? (
          <Icon name="check" size={14} className="text-leaf" />
        ) : (
          <Stars count={stars} size={11} />
        )}
      </span>
    </span>
  );
}

/** The small marker in the list. */
export function ListMarker({ checkpoint: { state, kind, number } }: { checkpoint: Checkpoint }) {
  const icon: IconName | null =
    state === "completed"
      ? "check"
      : state === "locked"
        ? "lock"
        : state === "coming_soon"
          ? "clock"
          : kind === "quiz"
            ? "flag"
            : null;
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${
        state === "completed" ? "border-transparent bg-leaf-soft text-leaf-ink" : FILL[state]
      }`}
      aria-hidden
    >
      {icon ? <Icon name={icon} size={17} /> : number}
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

export function checkpointAction({ state }: Checkpoint, resumeStep: string | null): string {
  if (state === "completed") return "Play again";
  return state === "current" && resumeStep ? "Continue" : "Start";
}

export const levelHref = ({ id }: Checkpoint) => `/learn/level/${id}`;
