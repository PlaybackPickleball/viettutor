import { BackLink } from "@/components/nav/BackLink";

type Props = {
  backHref: string;
  backLabel: string;
  title: string;
  titleVi?: string;
  /** 1-based. Leave out on screens without steps. */
  step?: number;
  total?: number;
  minutesLeft?: number;
  /** Word before the count. */
  unit?: string;
};

/** The same top bar and step indicator for every lesson type. */
export function LessonHeader({ backHref, backLabel, title, titleVi, step, total, minutesLeft, unit = "Step" }: Props) {
  const hasSteps = typeof step === "number" && typeof total === "number" && total > 0;
  return (
    <header className="mb-4">
      <div className="flex items-center justify-between gap-3">
        <BackLink href={backHref} label={backLabel} />
        {hasSteps ? (
          <p className="text-sm font-medium text-ink/80">
            {unit} {step} of {total}
            {minutesLeft ? <span className="font-normal"> · about {minutesLeft} min left</span> : null}
          </p>
        ) : null}
      </div>
      {hasSteps ? (
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10"
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={step}
        >
          <div
            className="h-full rounded-full bg-coral transition-all motion-reduce:transition-none"
            style={{ width: `${Math.round((step / total) * 100)}%` }}
          />
        </div>
      ) : null}
      <h1 className="mt-3 font-display text-2xl text-ink">{title}</h1>
      {titleVi ? (
        <p className="text-sm text-ink/75" lang="vi">
          {titleVi}
        </p>
      ) : null}
    </header>
  );
}

export function minutesLeft(durationMin: number, stepIndex: number, total: number): number {
  return Math.max(1, Math.ceil((durationMin * (total - stepIndex)) / Math.max(1, total)));
}
