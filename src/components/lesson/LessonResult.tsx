"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { StampEarned } from "@/components/learn/StampEarned";
import { HeroArt } from "@/components/ui/HeroArt";
import { Icon } from "@/components/ui/Icon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Stars } from "@/components/ui/Stars";
import { loadAdventureMap, mapPositions, type Chapter } from "@/lib/learn/adventureMap";
import type { StarCount } from "@/lib/learn/stars";
import { practiceLesson } from "@/lib/liveTutor/lessons";
import { conversationOffer } from "@/lib/liveTutor/offers";

type Props = {
  /** The lesson's id on the journey map, to show its chapter. */
  lessonId?: string;
  /** Null when this run had nothing to score. */
  stars?: StarCount | null;
  best?: StarCount | null;
  improved?: boolean;
  children?: ReactNode;
};

/** What the learner sees after the last step: the saved result, then the chapter it moved on. */
export function LessonResult({ lessonId, stars = null, best = null, improved = false, children }: Props) {
  const [chapter, setChapter] = useState<Chapter | null>(null);

  useEffect(() => {
    const here = mapPositions(loadAdventureMap()).find((p) => p.checkpoint.id === lessonId);
    setChapter(here?.chapter ?? null);
  }, [lessonId]);

  return (
    <div className="space-y-4">
      <HeroArt scene="win" />
      {stars ? (
        <div className="text-center">
          <Stars count={stars} size={34} />
          <p className="mt-1 text-sm font-medium text-ink">
            {stars} of 3 stars
            {improved ? " · New best score" : best && best > stars ? ` · Your best is ${best}` : ""}
          </p>
          <p className="mt-0.5 text-xs text-ink/75">
            {stars === 3
              ? "You got nearly everything right first time."
              : `Get ${stars === 1 ? 7 : 9} in 10 right first time for ${stars === 1 ? "two" : "three"} stars.`}
          </p>
        </div>
      ) : null}
      {children}
      {chapter ? (
        <div className="ami-card px-4 py-3">
          <p className="mb-2 flex justify-between gap-3 text-sm text-ink">
            <span className="font-semibold">{chapter.placeEn}</span>
            <span className="text-ink/75">
              {chapter.completed} of {chapter.total} lessons
            </span>
          </p>
          <ProgressBar value={chapter.completed} total={chapter.total} />
        </div>
      ) : null}
      {practiceLesson(lessonId) ? (
        <Link
          href={`/practice/tutor?lesson=${lessonId}`}
          className="ami-card flex min-h-14 items-center gap-3 px-4 py-3 text-sm font-semibold text-ink hover:bg-soft/60"
        >
          <Icon name="mic" className="text-coral-ink" />
          <span className="flex-1">Practice with your tutor</span>
          <Icon name="right" size={18} className="text-ink/60" />
        </Link>
      ) : null}
      {conversationOffer(lessonId) ? (
        <Link
          href={conversationOffer(lessonId)!.href}
          className="ami-card flex min-h-14 items-center gap-3 px-4 py-3 text-sm font-semibold text-ink hover:bg-soft/60"
        >
          <Icon name="mic" className="text-coral-ink" />
          <span className="flex-1">{conversationOffer(lessonId)!.label}</span>
          <Icon name="right" size={18} className="text-ink/60" />
        </Link>
      ) : null}
      <StampEarned />
    </div>
  );
}
