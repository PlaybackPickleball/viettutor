import { describe, expect, it } from "vitest";
import { glossesCoverTokens } from "./translateCoverage";

describe("glossesCoverTokens", () => {
  it("accepts phrase spans that cover every token once", () => {
    expect(
      glossesCoverTokens(5, [
        { start: 0, end: 0, textEn: "I" },
        { start: 1, end: 1, textEn: "miss" },
        { start: 2, end: 2, textEn: "you" },
        { start: 3, end: 4, textEn: "every day" },
      ]),
    ).toBe(true);
  });

  it("rejects gaps", () => {
    expect(glossesCoverTokens(3, [{ start: 0, end: 0, textEn: "I" }])).toBe(false);
  });

  it("drops an overlapping gloss and still requires full coverage", () => {
    expect(
      glossesCoverTokens(3, [
        { start: 0, end: 1, textEn: "miss you" },
        { start: 1, end: 1, textEn: "you" },
      ]),
    ).toBe(false);
  });
});
