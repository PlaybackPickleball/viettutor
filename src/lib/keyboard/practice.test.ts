import { describe, expect, it } from "vitest";
import { gradeAnPractice, gradeChaoPractice, normalizePracticeAnswer } from "./practice";

describe("keyboard practice grading", () => {
  it("accepts composed and decomposed ăn", () => {
    expect(gradeAnPractice("  Ăn ").ok).toBe(true);
    expect(gradeAnPractice("a\u0306n").ok).toBe(true);
    expect(normalizePracticeAnswer("a\u0306n")).toBe("ăn");
  });

  it("hints for plain an and raw awn without converting them", () => {
    expect(gradeAnPractice("an").message).toMatch(/Add w/);
    expect(gradeAnPractice("awn").message).toMatch(/Still seeing awn/);
    expect(gradeAnPractice("awn").ok).toBe(false);
  });

  it("accepts chào and flags raw chaof", () => {
    expect(gradeChaoPractice("Chào").ok).toBe(true);
    expect(gradeChaoPractice("cha\u0300o").ok).toBe(true);
    expect(gradeChaoPractice("chaof").ok).toBe(false);
  });
});
