"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { AdventureChapter, sectionKey } from "@/components/learn/AdventureChapter";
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
  const [open, setOpen] = useState<Set<string>>(new Set());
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
    const at = positions.find((p) => p.checkpoint.state === "current");
    if (at) setOpen(new Set([at.chapter.id, sectionKey(at.chapter, at.section)]));
  });

  useLayoutEffect(() => {
    if (!state || centered.current) return;
    centered.current = true;
    holdCurrentInView();
  }, [state]);

  function toggle(key: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function changeView(next: MapView) {
    saveMapView(next);
    setView(next);
  }

  const total = state?.chapters.reduce((n, c) => n + c.total, 0) ?? 0;
  const completed = state?.chapters.reduce((n, c) => n + c.completed, 0) ?? 0;

  return (
    <div className="studio-shell scene-wash overflow-x-clip">
      <AppHeader title="Learn" titleVi="Học" />

      {!state ? (
        <p className="text-ink/75" role="status">
          Loading your map…
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-ink/80">
              {completed} of {total} lessons completed
            </p>
            <div
              className="flex rounded-2xl bg-paper p-1 ring-1 ring-[#e0d0bc]"
              role="group"
              aria-label="Show lessons as"
            >
              {(["map", "list"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  className={`rounded-xl px-4 text-sm font-medium ${view === id ? "bg-coral-deep text-paper" : "text-ink/80"}`}
                  onClick={() => changeView(id)}
                >
                  {id === "map" ? "Map" : "List"}
                </button>
              ))}
            </div>
          </div>

          <Link
            href="/family-inbox"
            className="mt-3 flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-coral/15 px-4 py-2.5 ring-1 ring-coral/30"
          >
            <span>
              <span className="font-medium text-ink">Family Inbox</span>{" "}
              <span className="text-sm text-ink/80">
                · {state.inbox.completed} of {state.inbox.total} answered
              </span>
              <span className="block text-sm text-ink/80">Real family messages, open any time</span>
            </span>
            <span className="text-coral-ink" aria-hidden>
              →
            </span>
          </Link>

          <ol className={view === "map" ? "mt-2" : "mt-4 space-y-3"} aria-label="Chapters">
            {state.chapters.map((chapter, i) => (
              <AdventureChapter
                key={chapter.id}
                chapter={chapter}
                stamped={state.stamped.has(chapter.id)}
                last={i === state.chapters.length - 1}
                view={view}
                resumeStep={state.resumeStep}
                fresh={fresh}
                isOpen={(key) => open.has(key)}
                onToggle={toggle}
              />
            ))}
          </ol>
          <StampEarned floating />
        </>
      )}
    </div>
  );
}

/** Safari can put back its own saved scroll just after a reload, so hold the position until that settles. */
function holdCurrentInView() {
  const input = ["pointerdown", "touchstart", "wheel", "keydown"];
  const startedAt = performance.now();
  let touched = false;
  const stop = () => {
    touched = true;
    input.forEach((type) => window.removeEventListener(type, stop));
  };
  input.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  const hold = () => {
    if (touched) return;
    centerCurrent();
    if (performance.now() - startedAt < 700) requestAnimationFrame(hold);
    else stop();
  };
  hold();
}

/** Leaves the page at the top when the current lesson is already in view there. */
function centerCurrent() {
  const node = document.querySelector('[data-state="current"]');
  if (!node) return;
  const box = node.getBoundingClientRect();
  const top = box.top + window.scrollY;
  const tabBar = document.querySelector('nav[aria-label="Primary"]')?.getBoundingClientRect().height ?? 0;
  const visible = window.innerHeight - tabBar;
  window.scrollTo(0, top + box.height <= visible - 16 ? 0 : top + box.height / 2 - visible / 2);
}
