"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { centerCheckpoint } from "@/components/learn/centerCheckpoint";
import { ChapterList } from "@/components/learn/ChapterList";
import { JourneyMap } from "@/components/learn/JourneyMap";
import { StampEarned } from "@/components/learn/StampEarned";
import { AppHeader } from "@/components/nav/AppHeader";
import { useOnShow } from "@/hooks/useOnShow";
import { needsHomePathChooser, resolveHomePrimary } from "@/lib/experience/resume";
import { inboxOverall, loadFamilyInbox } from "@/lib/familyInbox/progress";
import { loadAdventureMap, mapPositions, markCurrent, type Chapter } from "@/lib/learn/adventureMap";
import { loadAdventure, saveMapView, takeNewlyCompleted, type MapView } from "@/lib/learn/adventureStamps";

type LearnState = {
  chapters: Chapter[];
  stamped: Set<string>;
  resumeStep: string | null;
  inbox: { completed: number; total: number };
};

function readLearn(): LearnState {
  const next = resolveHomePrimary();
  // Before a path is chosen the marker falls to the first open lesson.
  const chapters = markCurrent(loadAdventureMap(), needsHomePathChooser() ? "" : next.href);
  const current = mapPositions(chapters).find((p) => p.checkpoint.state === "current")?.checkpoint;
  const { stamps } = loadAdventure();
  return {
    chapters,
    stamped: new Set(chapters.filter((c) => c.done || stamps[c.id]).map((c) => c.id)),
    resumeStep:
      next.stepNumber && current?.href === next.href ? `Step ${next.stepNumber} of ${next.stepTotal}` : null,
    inbox: inboxOverall(loadFamilyInbox()),
  };
}

export function LearnPathClient() {
  const [state, setState] = useState<LearnState | null>(null);
  const [view, setView] = useState<MapView>("map");
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const centered = useRef(false);

  useOnShow(() => {
    const next = readLearn();
    const positions = mapPositions(next.chapters);
    const completed = positions.filter((p) => p.checkpoint.state === "completed").map((p) => p.checkpoint.id);
    const added = takeNewlyCompleted(completed);
    setFresh((prev) => new Set([...prev, ...added]));
    setState(next);
    if (state) return;
    setView(loadAdventure().view);
  });

  useEffect(() => {
    // The map picks its own opening position. Safari could restore an older one over it after a reload.
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = "auto";
    };
  }, []);

  useLayoutEffect(() => {
    if (!state || centered.current) return;
    centered.current = true;
    centerCheckpoint('[data-state="current"]', { fromTop: true });
  }, [state]);

  function changeView(next: MapView) {
    saveMapView(next);
    setView(next);
  }

  return (
    <div className="studio-shell scene-wash overflow-x-clip">
      <AppHeader />

      {!state ? (
        <p className="text-ink/80" role="status">
          Loading your map…
        </p>
      ) : (
        <>
          {view === "list" ? (
            <h1 className="mb-3 font-display text-3xl text-ink">
              <span className="sr-only">Learn: </span>Your Journey
            </h1>
          ) : null}
          <div className="mb-3 flex items-stretch justify-between gap-2">
            <Link
              href="/family-inbox"
              className="flex min-h-12 min-w-0 flex-1 flex-col justify-center rounded-2xl border-2 border-ink bg-amber/30 px-3 leading-tight"
            >
              <span className="font-display text-base font-bold text-ink">Family Inbox</span>
              <span className="text-xs text-ink/85">
                {state.inbox.completed} of {state.inbox.total} answered
              </span>
            </Link>
            <div
              className="flex rounded-2xl border-2 border-ink bg-paper p-0.5"
              role="group"
              aria-label="Show lessons as"
            >
              {(["map", "list"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  className={`rounded-xl px-4 font-display text-base font-bold ${view === id ? "bg-coral-deep text-paper" : "text-ink"}`}
                  onClick={() => changeView(id)}
                >
                  {id === "map" ? "Map" : "List"}
                </button>
              ))}
            </div>
          </div>

          {view === "map" ? (
            <JourneyMap
              chapters={state.chapters}
              stamped={state.stamped}
              resumeStep={state.resumeStep}
              fresh={fresh}
            />
          ) : (
            <ChapterList chapters={state.chapters} resumeStep={state.resumeStep} />
          )}
          <StampEarned floating />
        </>
      )}
    </div>
  );
}
