import { beforeEach, describe, expect, it, vi } from "vitest";
import { listAlphabetGroups } from "@/lib/alphabetFoundations/groups";
import { chooseTrack, resolveHomePrimary, touchDanhVanActivity, touchFamilyInboxActivity } from "@/lib/experience/resume";
import { browserStore } from "@/lib/experience/store";
import { JOURNEY_UNITS } from "@/lib/journey/catalog";
import { markJourneyLessonComplete, resolveContinueLearning } from "@/lib/journey/progress";
import { loadLessonStep, saveLessonStep } from "@/lib/nav/lessonStep";
import { todaysRecommendations } from "./recommendations";
import { loadRoadmap, nextRoadmapStage } from "./roadmap";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

function saveAlphabet(groups: Record<string, { completed: boolean; stepIndex: number }>) {
  const updatedAt = new Date().toISOString();
  localStorage.setItem(
    "ami-lingua.alphabet-foundations.v1",
    JSON.stringify({
      version: 1,
      groups: Object.fromEntries(Object.entries(groups).map(([id, g]) => [id, { ...g, updatedAt }])),
      updatedAt,
    }),
  );
}

beforeEach(() => {
  const storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", { localStorage: storage, sessionStorage: memoryStorage() });
});

describe("roadmap", () => {
  it("lists the six stages in order and never links what is not built", () => {
    const stages = loadRoadmap();
    expect(stages.map((s) => s.id)).toEqual(["alphabet", "tones", "danh_van", "words", "sentences", "conversations"]);
    expect(stages.at(-1)).toMatchObject({ available: false, href: null, done: false });
    expect(nextRoadmapStage(stages)?.id).toBe("alphabet");
  });

  it("moves on once every alphabet group is done", () => {
    saveAlphabet(Object.fromEntries(listAlphabetGroups().map((g) => [g.id, { completed: true, stepIndex: 0 }])));
    expect(nextRoadmapStage()?.id).toBe("tones");
    chooseTrack(browserStore(), "alphabet");
    expect(resolveHomePrimary().finishedNote).toContain("finished the alphabet");
  });
});

describe("Home", () => {
  it("shows the saved alphabet step and the time left", () => {
    chooseTrack(browserStore(), "alphabet");
    saveAlphabet({ g1: { completed: false, stepIndex: 2 } });
    const total = listAlphabetGroups()[0]!.steps.length;
    const home = resolveHomePrimary();
    expect(home).toMatchObject({ href: "/alphabet/g/g1", stepNumber: 3, stepTotal: total });
    expect(home.minutesLeft).toBeLessThanOrEqual(home.durationMin);
  });

  it("keeps the chosen track after other lessons are opened", () => {
    const store = browserStore();
    chooseTrack(store, "alphabet");
    touchDanhVanActivity(store, "w0-l01", 2);
    touchFamilyInboxActivity(store, "dinner-ma", 1);
    expect(resolveHomePrimary().track).toBe("alphabet");
  });
});

describe("guided lessons", () => {
  it("never offers a map screen as the next lesson", () => {
    const hubs = ["u3-more", "u4-hub", "u5-hub", "u7-library"];
    const seen: string[] = [];
    for (let i = 0; i < 80; i++) {
      const next = resolveContinueLearning();
      if (seen.includes(next.lessonId)) break;
      seen.push(next.lessonId);
      markJourneyLessonComplete(next.lessonId);
    }
    expect(seen.filter((id) => hubs.includes(id))).toEqual([]);
    const playable = JOURNEY_UNITS.flatMap((u) => u.lessons).filter((l) => l.kind === "live" && !hubs.includes(l.id));
    expect(seen).toHaveLength(playable.length);
  });
});

describe("today's recommendations", () => {
  it("suggests a lesson only after the learner has a track", () => {
    expect(todaysRecommendations(browserStore()).map((r) => r.id)).toEqual(["song"]);
    chooseTrack(browserStore(), "family_inbox");
    expect(todaysRecommendations(browserStore()).map((r) => r.id)).toEqual(["lesson", "song"]);
  });
});

describe("lesson steps", () => {
  it("keeps a step, ignores one out of range, and clears on zero", () => {
    saveLessonStep("/dau-thanh/lesson/sac", 3);
    expect(loadLessonStep("/dau-thanh/lesson/sac", 6)).toBe(3);
    expect(loadLessonStep("/dau-thanh/lesson/sac", 3)).toBe(0);
    saveLessonStep("/dau-thanh/lesson/sac", 0);
    expect(loadLessonStep("/dau-thanh/lesson/sac", 6)).toBe(0);
  });
});
