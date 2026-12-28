"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { TopBar } from "@/components/nav/TopBar";
import { HeroArt, type Scene } from "@/components/ui/HeroArt";
import { sceneForPath } from "@/lib/nav/scene";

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
  action?: ReactNode;
  /** The picture for this screen. False leaves it out. */
  art?: Scene | false;
};

/** The same top bar, step count and small picture for every lesson type. */
export function LessonHeader({ step, total, minutesLeft, unit = "Step", art, ...bar }: Props) {
  const path = usePathname();
  const hasSteps = typeof step === "number" && typeof total === "number" && total > 0;
  const scene = art === false ? null : (art ?? sceneForPath(path));
  return (
    <header className="mb-4">
      <TopBar {...bar} />
      {hasSteps ? (
        <div className="mt-3 flex items-center gap-3">
          <div
            className="h-[7px] flex-1 overflow-hidden rounded-full bg-[#e8e0d4]"
            role="progressbar"
            aria-label="Lesson progress"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={step}
          >
            <div
              className="h-full rounded-full bg-coral transition-all"
              style={{ width: `${Math.round((step / total) * 100)}%` }}
            />
          </div>
          <p className="text-xs font-medium text-ink/75">
            {unit} {step} of {total}
            {minutesLeft ? ` · ${minutesLeft} min` : null}
          </p>
        </div>
      ) : null}
      {scene ? <HeroArt scene={scene} size="short" className={hasSteps ? "mt-3" : "mt-4"} /> : null}
    </header>
  );
}

export function minutesLeft(durationMin: number, stepIndex: number, total: number): number {
  return Math.max(1, Math.ceil((durationMin * (total - stepIndex)) / Math.max(1, total)));
}
