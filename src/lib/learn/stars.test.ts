import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fairStars, finishLessonScore, loadLessonStars, markFirstAnswer, startLessonScore } from "./stars";

beforeEach(() => {
  const mem = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, v),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

function run(answers: boolean[]) {
  startLessonScore("g1", false);
  answers.forEach((ok, i) => markFirstAnswer("g1", `q${i}`, ok));
  return finishLessonScore("g1");
}
const right = (n: number, of: number) => Array.from({ length: of }, (_, i) => i < n);

describe("fair stars", () => {
  it("gives one star for finishing, two from 70% and three from 90%", () => {
    expect([0, 0.69, 0.7, 0.89, 0.9, 1].map(fairStars)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it("counts only the first answer to each question", () => {
    startLessonScore("g1", false);
    markFirstAnswer("g1", "q1", false);
    markFirstAnswer("g1", "q1", true);
    markFirstAnswer("g1", "q2", true);
    expect(finishLessonScore("g1")).toMatchObject({ correct: 1, total: 2, stars: 1 });
  });

  it("keeps the best result when a replay goes worse, and says when it goes better", () => {
    expect(run(right(7, 10))).toMatchObject({ stars: 2, best: 2, improved: false });
    expect(run(right(2, 10))).toMatchObject({ stars: 1, best: 2, improved: false });
    expect(run(right(10, 10))).toMatchObject({ stars: 3, best: 3, improved: true });
    expect(loadLessonStars()).toEqual({ g1: 3 });
  });

  it("keeps earlier answers when a lesson is reopened in the middle", () => {
    startLessonScore("g1", false);
    markFirstAnswer("g1", "q1", false);
    startLessonScore("g1", true);
    markFirstAnswer("g1", "q2", true);
    expect(finishLessonScore("g1")).toMatchObject({ correct: 1, total: 2 });
  });

  it("gives no stars when the first half was answered before scores were saved", () => {
    startLessonScore("g1", true);
    markFirstAnswer("g1", "q2", true);
    expect(finishLessonScore("g1")).toMatchObject({ stars: null, best: null });
    expect(loadLessonStars()).toEqual({});
  });

  it("gives no stars when nothing was graded", () => {
    expect(run([])).toMatchObject({ stars: null, best: null });
  });

  it("waits for every sentence of a lesson that spans several pages", () => {
    markFirstAnswer("s-l01", "a", true);
    expect(finishLessonScore("s-l01", 2).stars).toBeNull();
    markFirstAnswer("s-l01", "b", true);
    expect(finishLessonScore("s-l01", 2).stars).toBe(3);
  });
});
