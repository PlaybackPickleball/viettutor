import { describe, expect, it } from "vitest";
import { finalParticleGloss, glossAgreesWithLine } from "./contextGlosses";
import { displayGlossesForLine, phraseMeaningAt } from "./displayGlosses";
import { myKaraokeToKaraokeSong } from "./toKaraokeSong";
import type { MyKaraokeLine, MyKaraokeSongMeta } from "./types";

const savedLine: MyKaraokeLine = {
  id: "l1",
  textVi: "Bây giờ mình về nha",
  textEn: "I'm going home now",
  translationSource: "machine",
  phraseGlosses: [
    { start: 0, end: 1, textEn: "now" },
    { start: 2, end: 2, textEn: "I" },
    { start: 3, end: 3, textEn: "to return / come home" },
    { start: 4, end: 4, textEn: "dental" },
  ],
  wordGlosses: ["now", "now", "I", "to return / come home", "dental"],
  start: 0,
  end: 4,
};

describe("glosses in context", () => {
  it("reads a saved nha as a friendly ending, not dental", () => {
    const glosses = displayGlossesForLine(savedLine);
    expect(glosses.map((g) => g.textEn)).toEqual([
      "now",
      "I",
      "to return / come home",
      "okay? (friendly ending)",
    ]);
    expect(savedLine.phraseGlosses?.[4]).toBeUndefined();
    expect(savedLine.phraseGlosses?.[3]?.textEn).toBe("dental");
  });

  it("shows the corrected gloss on the karaoke stage", () => {
    const song = { id: "my-1", title: "t", durationSec: 4, lines: [savedLine] } as unknown as MyKaraokeSongMeta;
    const tokens = myKaraokeToKaraokeSong(song, "").lines[0]!.tokens;
    expect(tokens.at(-1)?.contextualEnglish).toBe("okay? (friendly ending)");
    expect(tokens[0]?.phraseGroupId).toBe(tokens[1]?.phraseGroupId);
  });

  it("only treats nha as a particle at the end of a clause", () => {
    expect(finalParticleGloss(["về", "nha", "em"], 1)).toMatch(/friendly/);
    expect(finalParticleGloss(["đi", "nha,", "mai", "gặp"], 1)).toMatch(/friendly/);
    expect(finalParticleGloss(["phòng", "nha", "khoa"], 1)).toBeNull();
    expect(finalParticleGloss(["nha"], 0)).toBeNull();
  });

  it("hides a lone lookup that the line does not support", () => {
    const line: MyKaraokeLine = {
      ...savedLine,
      textVi: "Lòng buồn vương vấn",
      textEn: "My heart is sad and lingering",
      phraseGlosses: [
        { start: 0, end: 0, textEn: "intestines" },
        { start: 1, end: 1, textEn: "sad" },
        { start: 2, end: 3, textEn: "linger" },
      ],
      wordGlosses: undefined,
    };
    expect(displayGlossesForLine(line).map((g) => g.textEn)).toEqual(["sad", "linger"]);
  });

  it("matches word endings and pronoun forms", () => {
    expect(glossAgreesWithLine("me", "I miss you")).toBe(true);
    expect(glossAgreesWithLine("to walk", "We walked home")).toBe(true);
    expect(glossAgreesWithLine("not", "I don't know")).toBe(true);
    expect(glossAgreesWithLine("dental", "I'm going home now")).toBe(false);
  });

  it("offers a phrase meaning only when the line’s English backs it up", () => {
    const line: MyKaraokeLine = {
      ...savedLine,
      textVi: "Anh nhớ em mỗi ngày",
      textEn: "I miss you every day.",
      phraseMeanings: [{ start: 3, end: 4, text: "mỗi ngày", meaning: "every day" }],
    };
    expect(phraseMeaningAt(line, 3)?.meaning).toBe("every day");
    expect(phraseMeaningAt(line, 0)).toBeNull();
    expect(phraseMeaningAt({ ...line, textEn: "I miss you." }, 3)).toBeNull();
  });
});
