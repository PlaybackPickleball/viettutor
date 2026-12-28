import { needsHomePathChooser, resolveHomePrimary } from "@/lib/experience/resume";
import { loadAdventureMap, mapPositions, markCurrent, type Chapter } from "./adventureMap";

export type JourneyState = {
  chapters: Chapter[];
  /** Where the current lesson reopens, such as "Step 3 of 8". Null when it starts from the beginning. */
  resumeStep: string | null;
};

/** The map with the lesson Home continues marked as current. */
export function readJourney(): JourneyState {
  const next = resolveHomePrimary();
  // Before a path is chosen the marker falls to the first open lesson.
  const chapters = markCurrent(loadAdventureMap(), needsHomePathChooser() ? "" : next.href);
  const current = mapPositions(chapters).find((p) => p.checkpoint.state === "current")?.checkpoint;
  return {
    chapters,
    resumeStep:
      next.stepNumber && current?.href === next.href ? `Step ${next.stepNumber} of ${next.stepTotal}` : null,
  };
}
