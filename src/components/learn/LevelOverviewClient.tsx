"use client";

import Link from "next/link";
import { useState } from "react";
import { checkpointAction, checkpointStatus, checkpointTitle } from "@/components/learn/CheckpointNode";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { Icon } from "@/components/ui/Icon";
import { Stars } from "@/components/ui/Stars";
import { useOnShow } from "@/hooks/useOnShow";
import { mapPositions } from "@/lib/learn/adventureMap";
import { readJourney, type JourneyState } from "@/lib/learn/journeyState";
import { levelContents } from "@/lib/learn/levelContents";

/** One level before it is opened or replayed: the saved result and what it teaches. */
export function LevelOverviewClient({ levelId }: { levelId: string }) {
  const [journey, setJourney] = useState<JourneyState | null>(null);
  useOnShow(() => setJourney(readJourney()));

  const here = journey && mapPositions(journey.chapters).find((p) => p.checkpoint.id === levelId);
  const back = (
    <Link href="/learn" className="text-link w-full">
      Back to journey
    </Link>
  );

  if (!journey || !here) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/learn" backLabel="Learn" title="Level overview" />
        <p className="text-ink/75" role="status">
          {journey ? "This level isn’t on your map." : "Loading…"}
        </p>
        {journey ? <LessonAction>{back}</LessonAction> : null}
      </div>
    );
  }

  const { chapter, checkpoint } = here;
  const { state, stars, detail, href } = checkpoint;
  const { note, items } = levelContents(checkpoint.id);
  const done = state === "completed";

  return (
    <div className="studio-shell animate-riseIn">
      <LessonHeader backHref="/learn" backLabel="Learn" title="Level overview" />
      <h2 className="font-display text-2xl text-ink">{checkpointTitle(checkpoint)}</h2>
      <p className="mt-1 text-ink/75">
        {chapter.placeEn} · {chapter.subjectEn}
      </p>

      {done ? (
        <section
          className="ami-card mt-4 flex items-center justify-between gap-3 px-4 py-4"
          aria-label="Your result"
        >
          {stars === null ? (
            <>
              <div>
                <h3 className="font-display text-lg text-ink">Completed</h3>
                <p className="text-sm text-ink/75">No star score is saved for this level.</p>
              </div>
              <Icon name="check" size={26} className="shrink-0 text-leaf" />
            </>
          ) : (
            <>
              <div>
                <h3 className="font-display text-lg text-ink">Best score</h3>
                <p className="text-sm text-ink/75">
                  {stars} of 3 stars, from questions you got right first time
                </p>
              </div>
              <span className="shrink-0">
                <Stars count={stars} size={26} />
              </span>
            </>
          )}
        </section>
      ) : (
        <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
          <Icon name={state === "locked" ? "lock" : "clock"} size={18} className="text-leaf" />
          {checkpointStatus(checkpoint, journey.resumeStep)}
        </p>
      )}

      {note || detail || items.length > 0 ? (
        <section className="ami-card mt-3 px-4 py-4">
          <h3 className="font-display text-lg text-ink">In this level</h3>
          {note ? <p className="mt-1 text-sm text-ink/75">{note}</p> : null}
          {detail && items.length === 0 ? <p className="mt-1 text-sm text-ink/75">{detail}</p> : null}
          {items.length > 0 ? (
            <ul
              className={
                items.some((item) => item.en) ? "mt-2 divide-y divide-rule" : "mt-3 flex flex-wrap gap-2"
              }
            >
              {items.map((item) =>
                item.en ? (
                  <li key={item.vi} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
                    <span className="font-semibold text-ink" lang="vi">
                      {item.vi}
                    </span>
                    <span className="text-sm text-ink/75">{item.en}</span>
                  </li>
                ) : (
                  <li
                    key={item.vi}
                    className="rounded-xl bg-soft px-4 py-2 font-display text-xl text-ink"
                    lang="vi"
                  >
                    {item.vi}
                  </li>
                ),
              )}
            </ul>
          ) : null}
        </section>
      ) : null}

      {done ? (
        <p className="mt-3 rounded-2xl bg-leaf-soft px-4 py-3 text-sm text-leaf-ink">
          Playing again keeps your chapter progress{stars === null ? "" : " and your best score"}.
        </p>
      ) : null}

      <LessonAction>
        {href ? (
          <Link href={href} className="teacher-btn-primary w-full" data-play-level={checkpoint.id}>
            <Icon name={done ? "repeat" : "play"} size={18} />
            {checkpointAction(checkpoint, journey.resumeStep)}
          </Link>
        ) : null}
        {back}
      </LessonAction>
    </div>
  );
}
