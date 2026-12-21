import { describe, expect, it } from "vitest";
import { answersMatchVi, isRawTelexAttempt, normalizeTypedVi } from "./validate";

describe("Vietnamese keyboard validation", () => {
  it("treats composed and decomposed spellings as the same word", () => {
    expect(answersMatchVi("cha\u0300o", "chào")).toBe(true);
    expect(normalizeTypedVi("  Xin   chào ")).toBe("Xin chào");
  });

  it("keeps tone and vowel marks distinct", () => {
    expect(answersMatchVi("ă", "â")).toBe(false);
    expect(answersMatchVi("á", "à")).toBe(false);
    expect(answersMatchVi("a", "ă")).toBe(false);
    expect(answersMatchVi("chao", "chào")).toBe(false);
  });

  it("flags raw Telex when the Vietnamese keyboard is not producing marks", () => {
    expect(isRawTelexAttempt("chaof", "chaof", "chào")).toBe(true);
    expect(isRawTelexAttempt("Xin chaof", "Xin chaof", "Xin chào")).toBe(true);
    expect(isRawTelexAttempt("chào", "chaof", "chào")).toBe(false);
    expect(isRawTelexAttempt("chao", "chaof", "chào")).toBe(false);
  });
});
