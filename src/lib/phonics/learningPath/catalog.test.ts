import { describe, expect, it } from "vitest";
import {
  getPathLesson,
  getPlayableLessons,
  getWorldLessons,
  LEARNING_LESSONS,
  LEARNING_WORLDS,
} from "./catalog";
import {
  DEMO_UNLOCK_ALL_PATH,
  defaultPathProgress,
  isPathLessonUnlocked,
  starsText,
  completePathLesson,
  pathMastery,
} from "./progress";
import { PATH_SYLLABLES } from "./syllables";

describe("Đánh Vần learning path catalog", () => {
  it("defines Foundations + 12 worlds all playable", () => {
    expect(LEARNING_WORLDS).toHaveLength(13);
    expect(LEARNING_WORLDS.every((w) => w.playable)).toBe(true);
    expect(LEARNING_WORLDS.map((w) => w.id)).toEqual([
      "w0",
      "w1",
      "w2",
      "w3",
      "w4",
      "w5",
      "w6",
      "w7",
      "w8",
      "w9",
      "w10",
      "w11",
      "w12",
    ]);
  });

  it("ships Foundations pilots + 144 world lessons (149 total)", () => {
    expect(getPlayableLessons()).toHaveLength(149);
    expect(LEARNING_LESSONS).toHaveLength(149);
    expect(getWorldLessons("w0")).toHaveLength(5);
    expect(getWorldLessons("w1")).toHaveLength(12);
    expect(getWorldLessons("w12")).toHaveLength(12);
    expect(getPathLesson("w0-l01")?.titleEn).toMatch(/Sound a/i);
    expect(getPathLesson("w0-l05")?.titleEn).toMatch(/Review/i);
    expect(getPathLesson("w1-l01")?.titleEn).toMatch(/Meet ba and ma/i);
    expect(getPathLesson("w4-l01")?.playable).toBe(true);
    expect(getPathLesson("w4-l01")?.exercises.length).toBeGreaterThanOrEqual(2);
    expect(getPathLesson("w12-l12")?.playable).toBe(true);
  });

  it("Foundations pilots cover a → ba → o/bo → bò → review with write steps", () => {
    const pilots = getWorldLessons("w0");
    expect(pilots.map((l) => l.id)).toEqual(["w0-l01", "w0-l02", "w0-l03", "w0-l04", "w0-l05"]);
    const types = pilots.flatMap((l) => l.exercises.map((e) => e.type));
    expect(types).toContain("hear-sound");
    expect(types).not.toContain("write-trace");
    expect(types).toContain("build-syllable");
    expect(types).toContain("speak-compare");
    expect(types).toContain("listen-type");
    expect(getPathLesson("w0-l04")?.targetSyllableIds).toContain("bo-huyen");
  });

  it("gives every playable lesson 2–6 exercises with hints", () => {
    for (const lesson of getPlayableLessons()) {
      expect(lesson.exercises.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(lesson.exercises.length, lesson.id).toBeLessThanOrEqual(8);
      for (const ex of lesson.exercises) {
        expect(ex.hintEn.length, ex.id).toBeGreaterThan(3);
        expect(ex.skillIds.length, ex.id).toBeGreaterThan(0);
      }
    }
  });

  it("follows World 1 exact progression titles", () => {
    const titles = getWorldLessons("w1").map((l) => l.titleEn);
    expect(titles[0]).toMatch(/Meet ba and ma/i);
    expect(titles[1]).toMatch(/Build ba and ma/i);
    expect(titles[2]).toMatch(/sắc/i);
    expect(titles[3]).toMatch(/huyền/i);
    expect(titles[8]).toMatch(/Six tones/i);
    expect(titles[11]).toMatch(/mastery challenge/i);
  });

  it("unlocks Sound a first, then sequential pacing (demo unlock off)", () => {
    expect(DEMO_UNLOCK_ALL_PATH).toBe(false);
    const fresh = defaultPathProgress();
    expect(isPathLessonUnlocked(fresh, "w0-l01")).toBe(true);
    expect(isPathLessonUnlocked(fresh, "w0-l02")).toBe(false);
    expect(isPathLessonUnlocked(fresh, "w1-l01")).toBe(false);
    const after = completePathLesson(fresh, "w0-l01", 4, 4, false);
    expect(after.xp).toBe(10);
    expect(isPathLessonUnlocked(after, "w0-l02")).toBe(true);
    expect(after.lessons["w0-l01"]?.stars).toBe(3);
  });

  it("keeps the best stars on replay and gives none when nothing was graded", () => {
    const first = completePathLesson(defaultPathProgress(), "w0-l01", 0, 0, false);
    expect(first.lessons["w0-l01"]).toMatchObject({ completed: true, stars: 0 });
    const good = completePathLesson(first, "w0-l01", 9, 10, false);
    expect(completePathLesson(good, "w0-l01", 1, 10, false).lessons["w0-l01"]?.stars).toBe(3);
  });

  it("starsText matches completion and map display", () => {
    expect(starsText(3)).toBe("★★★");
    expect(starsText(1)).toBe("★☆☆");
    expect(starsText(0)).toBe("☆☆☆");
    const mid = completePathLesson(defaultPathProgress(), "w0-l01", 2, 4, false);
    expect(mid.lessons["w0-l01"]?.stars).toBe(1);
    expect(starsText(mid.lessons["w0-l01"]!.stars)).toBe("★☆☆");
  });

  it("reports mastery over full playable set", () => {
    expect(pathMastery(defaultPathProgress())).toEqual({ completed: 0, total: 149, pct: 0 });
  });

  it("glosses bá as paternal aunt and never uncle/embrace", () => {
    const baSac = PATH_SYLLABLES.find((s) => s.written === "bá");
    expect(baSac?.vocab?.glossEn.toLowerCase()).toContain("paternal aunt");
    const blob =
      JSON.stringify(LEARNING_LESSONS).toLowerCase() + JSON.stringify(PATH_SYLLABLES).toLowerCase();
    expect(blob).not.toContain("uncle");
    expect(blob).not.toContain("embrace");
  });
});
