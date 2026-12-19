import { describe, expect, it } from "vitest";
import { lyricTokensFromText } from "./glossAlign";
import { knownPhraseSpans } from "./phraseSpans";

describe("knownPhraseSpans", () => {
  it("groups bây giờ as one phrase without inventing other spans", () => {
    const tokens = lyricTokensFromText("Bây giờ mình về nha.");
    expect(knownPhraseSpans("Bây giờ mình về nha.", tokens)).toEqual([{ start: 0, end: 1 }]);
  });

  it("groups cảm ơn and keeps accents", () => {
    const tokens = lyricTokensFromText("Cảm ơn bạn.");
    expect(tokens).toEqual(["Cảm", "ơn", "bạn."]);
    expect(knownPhraseSpans("Cảm ơn bạn.", tokens)).toEqual([{ start: 0, end: 1 }]);
  });
});
