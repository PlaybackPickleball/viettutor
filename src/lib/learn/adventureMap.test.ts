import { beforeEach, describe, expect, it, vi } from "vitest";
import { listAlphabetGroups } from "@/lib/alphabetFoundations/groups";
import {
  chooseTrack,
  resolveHomePrimary,
  touchDanhVanActivity,
  touchFamilyInboxActivity,
} from "@/lib/experience/resume";
import { browserStore } from "@/lib/experience/store";
import { JOURNEY_UNITS } from "@/lib/journey/catalog";
import { markJourneyLessonComplete, resolveContinueLearning } from "@/lib/journey/progress";
import { loadLessonStep, saveLessonStep } from "@/lib/nav/lessonStep";
import { todaysRecommendations } from "./recommendations";
import { getWorldLessons, LEARNING_WORLDS, getPlayableLessons } from "@/lib/phonics/learningPath";
import { listEssentialLessons } from "@/lib/sentences";
import { TONE_CARDS } from "@/lib/tones";
import { listPackLessons } from "@/lib/vocabulary";
import {
  chapterCheckpoints,
  chapterPages,
  loadAdventureMap,
  mapPositions,
  markCurrent,
  nextCheckpoint,
  PAGE_SIZE,
  progressText,
  type ChapterId,
} from "./adventureMap";
import { collectStamps, loadAdventure, saveMapView, takeNewlyCompleted } from "./adventureStamps";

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

const allGroups = () =>
  Object.fromEntries(listAlphabetGroups().map((g) => [g.id, { completed: true, stepIndex: 0 }]));
const put = (key: string, value: unknown) => localStorage.setItem(`ami-lingua.${key}`, JSON.stringify(value));
const chapter = (id: ChapterId) => loadAdventureMap().find((c) => c.id === id)!;
const point = (id: string) =>
  mapPositions(loadAdventureMap()).find((p) => p.checkpoint.id === id)!.checkpoint;
const tones = (mastered: string[], extra: object = {}) =>
  put("tones.v1", {
    version: 1,
    lessons: Object.fromEntries(
      mastered.map((id) => [id, { completed: true, mastered: true, bestQuizRatio: 1 }]),
    ),
    ...extra,
  });
const path = (ids: string[]) =>
  put("phonics-path.v1", {
    version: 1,
    lessons: Object.fromEntries(ids.map((id) => [id, { completed: true, stars: 1, attempts: 1 }])),
  });

describe("adventure map", () => {
  it("places every existing lesson once, with nothing invented", () => {
    const chapters = loadAdventureMap();
    expect(chapters.map((c) => c.id)).toEqual(["home", "lotus", "market", "cafe", "saigon", "karaoke"]);
    const ids = mapPositions(chapters).map((p) => p.checkpoint.id);
    expect(new Set(ids).size).toBe(ids.length);
    const real = [
      ...listAlphabetGroups().map((g) => g.id),
      ...TONE_CARDS.map((c) => c.journeyLessonId),
      "u2-l08",
      ...getPlayableLessons().map((l) => l.id),
      ...listPackLessons().map((l) => l.id),
      ...listEssentialLessons().map((l) => l.id),
      ...JOURNEY_UNITS.find((u) => u.id === "u1")!.lessons.map((l) => l.id),
      "hat-mua-vuong-van",
      "ngay-mai-nguoi-ta-lay-chong",
      "tones-intro",
      "tones-pitch",
      "tones-regional",
      "tones-diacritics",
      "u6",
      "u8",
    ];
    expect([...ids].sort()).toEqual([...real].sort());
  });

  it("starts a new learner on the first alphabet lesson and says why others are locked", () => {
    const chapters = markCurrent(loadAdventureMap(), "/learn/none");
    const home = chapterCheckpoints(chapters[0]!);
    expect(home[0]).toMatchObject({ state: "current", number: 1, href: "/alphabet/g/g1" });
    expect(home[1]).toMatchObject({ state: "locked", href: null, lockedReason: "Finish lesson 1 first" });
    expect(mapPositions(chapters).filter((p) => p.checkpoint.state === "current")).toHaveLength(1);
    expect(progressText(chapters[0]!)).toBe("0 of 7 lessons completed · 7 remaining");
  });

  it("counts from saved progress", () => {
    saveAlphabet({ g1: { completed: true, stepIndex: 0 }, g2: { completed: true, stepIndex: 0 } });
    expect(progressText(chapter("home"))).toBe("2 of 7 lessons completed · 5 remaining");
    expect(point("g3").state).toBe("available");
    expect(point("g4").lockedReason).toBe("Finish lesson 3 first");
  });

  it("opens groups the placement check marked as known, without counting them", () => {
    put("alphabet-foundations.v1", {
      version: 1,
      groups: {},
      placement: { startGroupId: "g3", familiarGroupIds: ["g1", "g2"], completedAt: "", noteEn: "" },
    });
    expect(chapter("home").completed).toBe(0);
    expect(point("g3").state).toBe("available");
    expect(point("g4").lockedReason).toBe("Finish lesson 3 first");
  });

  it("shows unbuilt conversations as coming soon, never as locked or counted", () => {
    const saigon = chapter("saigon");
    expect(saigon.total).toBe(8);
    expect(point("u6")).toMatchObject({ state: "coming_soon", href: null, number: null, lockedReason: null });
    for (const l of JOURNEY_UNITS[0]!.lessons) markJourneyLessonComplete(l.id);
    expect(chapter("saigon").done).toBe(true);
    expect(point("u6").state).toBe("coming_soon");
  });

  it("opens the Tone check after six learned tones, and a pass completes it", () => {
    const six = TONE_CARDS.map((c) => c.id);
    tones(six.slice(0, 5));
    expect(point("u2-l08")).toMatchObject({
      kind: "quiz",
      state: "locked",
      lockedReason: "Learn all six tones first",
    });
    tones(six);
    expect(point("u2-l08").state).toBe("available");
    tones(six, { masteryTest: { attempts: 1, bestRatio: 0.9, passed: true, lastAttemptAt: null } });
    expect(point("u2-l08").state).toBe("completed");
  });

  it("does not count a tone quiz below the pass mark", () => {
    put("tones.v1", {
      version: 1,
      lessons: { sac: { completed: true, mastered: false, bestQuizRatio: 0.5 } },
    });
    markJourneyLessonComplete("u2-l02");
    expect(point("u2-l02").state).toBe("available");
  });

  it("ends each Đánh Vần world after Foundations on its own challenge", () => {
    const worlds = chapter("market").sections;
    expect(worlds.map((w) => w.id)).toEqual(LEARNING_WORLDS.map((w) => w.id));
    for (const world of worlds.slice(1)) expect(world.checkpoints.at(-1)!.kind).toBe("quiz");
    path(getWorldLessons("w0").map((l) => l.id));
    expect(point("w1-l01").state).toBe("available");
    expect(point("w1-l12").state).toBe("locked");
  });

  it("splits long chapters into pages the path can hold, losing nothing", () => {
    for (const chapter of loadAdventureMap()) {
      const pages = chapterPages(chapter);
      expect(pages.every((p) => p.checkpoints.length > 0 && p.checkpoints.length <= PAGE_SIZE)).toBe(true);
      expect(pages.flatMap((p) => p.checkpoints)).toEqual(chapterCheckpoints(chapter));
    }
  });

  it("shows stars only where a finished lesson saved them", () => {
    path(["w0-l01"]);
    saveAlphabet({ g1: { completed: true, stepIndex: 0 } });
    expect(point("w0-l01").stars).toBe(1);
    expect(point("w0-l02").stars).toBeNull();
    expect(point("g1")).toMatchObject({ state: "completed", stars: null });
  });

  it("needs every lyric line, not an opened song", () => {
    put("sing-progress.v1", {
      "hat-mua-vuong-van": { songId: "hat-mua-vuong-van", modesCompleted: ["sing", "speak"], vocabSaved: 0 },
    });
    expect(point("hat-mua-vuong-van")).toMatchObject({ state: "available", detail: "0 of 29 lines learned" });
    put("learn-lyrics.v1", {
      "hat-mua-vuong-van": {
        completedLineIds: Array.from({ length: 29 }, (_, i) => `l${i}`),
        spokenLineIds: [],
      },
    });
    expect(point("hat-mua-vuong-van").state).toBe("completed");
  });

  it("puts the current marker on the lesson Home continues", () => {
    const store = browserStore();
    chooseTrack(store, "danh_van");
    path(["w0-l01"]);
    const chapters = markCurrent(loadAdventureMap(), resolveHomePrimary().href);
    const current = mapPositions(chapters).filter((p) => p.checkpoint.state === "current");
    expect(current.map((p) => p.checkpoint.id)).toEqual(["w0-l02"]);
  });

  it("looks from a chapter onward, then from the start", () => {
    expect(nextCheckpoint(loadAdventureMap(), "lotus")?.checkpoint.id).toBe("tones-intro");
    expect(nextCheckpoint(loadAdventureMap())?.checkpoint.id).toBe("g1");
  });
});

describe("stamps", () => {
  it("come only from a finished chapter, once, and are kept", () => {
    expect(collectStamps()).toEqual([]);
    saveAlphabet(allGroups());
    expect(collectStamps().map((c) => c.id)).toEqual(["home"]);
    expect(collectStamps()).toEqual([]);
    saveMapView("list");
    expect(loadAdventure()).toMatchObject({ view: "list", stamps: { home: expect.any(String) } });
  });

  it("reports lessons finished since the map was last seen", () => {
    expect(takeNewlyCompleted(["g1"])).toEqual([]);
    expect(takeNewlyCompleted(["g1", "g2"])).toEqual(["g2"]);
    expect(takeNewlyCompleted(["g1", "g2"])).toEqual([]);
  });
});

describe("Home", () => {
  it.each([
    ["alphabet", "/dau-thanh?chapter=intro", () => saveAlphabet(allGroups())],
    ["danh_van", "/vocab/pack/u4-l01", () => path(getPlayableLessons().map((l) => l.id))],
    [
      "guided",
      "/dau-thanh?chapter=intro",
      () => JOURNEY_UNITS[0]!.lessons.forEach((l) => markJourneyLessonComplete(l.id)),
    ],
  ] as const)("continues from a finished %s track to an exact lesson", (track, href, finish) => {
    chooseTrack(browserStore(), track);
    finish();
    const home = resolveHomePrimary();
    expect(home.href).toBe(href);
    expect(home.finishedNote).toContain("finished");
  });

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
    const playable = JOURNEY_UNITS.flatMap((u) => u.lessons).filter(
      (l) => l.kind === "live" && !hubs.includes(l.id),
    );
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
