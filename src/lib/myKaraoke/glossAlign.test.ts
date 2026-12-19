import { describe, expect, it } from "vitest";
import {
  lyricTokensFromText,
  mergeGlossGaps,
  phraseTextForGloss,
  validatePhraseGlosses,
} from "./glossAlign";

describe("validatePhraseGlosses", () => {
  const tokens = lyricTokensFromText("Bây giờ mình về nha.");

  it("keeps a multi-syllable phrase span", () => {
    expect(tokens).toEqual(["Bây", "giờ", "mình", "về", "nha."]);
    const glosses = validatePhraseGlosses(tokens.length, [
      { start: 0, end: 1, textEn: "now" },
      { start: 2, end: 2, textEn: "we (in this context)" },
      { start: 3, end: 3, textEn: "go home" },
      { start: 4, end: 4, textEn: "softens the suggestion" },
    ]);
    expect(glosses).toHaveLength(4);
    expect(phraseTextForGloss(tokens, glosses[0]!)).toBe("Bây giờ");
  });

  it("drops out-of-range and overlapping indexes instead of guessing", () => {
    const glosses = validatePhraseGlosses(tokens.length, [
      { start: 0, end: 1, textEn: "now" },
      { start: 1, end: 2, textEn: "overlap" },
      { start: 9, end: 10, textEn: "nope" },
      { start: 3, end: 2, textEn: "backwards" },
    ]);
    expect(glosses).toEqual([{ start: 0, end: 1, textEn: "now" }]);
  });
});

describe("mergeGlossGaps", () => {
  it("fills unknown dictionary gaps without overlapping AI spans", () => {
    const merged = mergeGlossGaps(
      3,
      [{ start: 0, end: 1, textEn: "now" }],
      [
        { start: 0, end: 0, textEn: "this" },
        { start: 2, end: 2, textEn: "we" },
      ],
    );
    expect(merged).toEqual([
      { start: 0, end: 1, textEn: "now" },
      { start: 2, end: 2, textEn: "we" },
    ]);
  });
});
