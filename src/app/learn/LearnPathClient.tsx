"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { centerCheckpoint } from "@/components/learn/centerCheckpoint";
import { ChapterList } from "@/components/learn/ChapterList";
import { JourneyMap } from "@/components/learn/JourneyMap";
import { StampEarned } from "@/components/learn/StampEarned";
import { AppHeader } from "@/components/nav/AppHeader";
import { LinkRow, RowList } from "@/components/ui/ListRow";
import { useOnShow } from "@/hooks/useOnShow";
import { inboxOverall, loadFamilyInbox } from "@/lib/familyInbox/progress";
import { mapPositions } from "@/lib/learn/adventureMap";
import { loadAdventure, saveMapView, takeNewlyCompleted, type MapView } from "@/lib/learn/adventureStamps";
import { readJourney, type JourneyState } from "@/lib/learn/journeyState";

type LearnState = JourneyState & {
  stamped: Set<string>;
  inbox: { completed: number; total: number };
};

function readLearn(): LearnState {
  const journey = readJourney();
  const { stamps } = loadAdventure();
  return {
    ...journey,
    stamped: new Set(journey.chapters.filter((c) => c.done || stamps[c.id]).map((c) => c.id)),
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
    <div className="studio-shell overflow-x-clip">
      <AppHeader />

      {!state ? (
        <p className="text-ink/80" role="status">
          Loading your map…
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-2xl text-ink">
              <span className="sr-only">Learn: </span>Your journey
            </h1>
            <div
              className="flex rounded-xl border border-rule bg-paper"
              role="group"
              aria-label="Show lessons as"
            >
              {(["map", "list"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  className={`rounded-xl px-3.5 text-sm font-semibold ${view === id ? "bg-coral-soft text-coral-ink" : "text-ink/75"}`}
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
            <div className="mt-3">
              <ChapterList chapters={state.chapters} resumeStep={state.resumeStep} />
            </div>
          )}
          <RowList className="mt-3">
            <LinkRow
              href="/family-inbox"
              icon="mail"
              title="Family Inbox"
              detail={`${state.inbox.completed} of ${state.inbox.total} messages answered`}
            />
          </RowList>
          <StampEarned floating />
        </>
      )}
    </div>
  );
}
