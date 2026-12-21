import { describe, expect, it } from "vitest";
import { validateAiLine } from "./translateValidate";

const line = {
  lineId: "line_001",
  tokens: ["Anh", "nhớ", "em", "mỗi", "ngày"],
};

describe("validateAiLine", () => {
  it("maps word ids and keeps a natural sentence", () => {
    const hit = validateAiLine(line, {
      lineId: "line_001",
      translationEn: "I miss you every day.",
      words: [
        { id: 0, text: "Anh", meaning: "I", context: "Male speaker referring to himself" },
        { id: 1, text: "nhớ", meaning: "miss" },
        { id: 2, text: "em", meaning: "you" },
        { id: 3, text: "mỗi", meaning: "every" },
        { id: 4, text: "ngày", meaning: "day" },
      ],
      phrases: [{ wordIds: [3, 4], text: "mỗi ngày", meaning: "every day" }],
    });
    expect(hit?.translationEn).toBe("I miss you every day.");
    expect(hit?.wordGlosses).toEqual(["I", "miss", "you", "every", "day"]);
    expect(hit?.phrases[0]?.meaning).toBe("every day");
    expect(hit?.glosses.some((g) => g.start === 3 && g.end === 4)).toBe(true);
  });

  it("rejects a rewritten original or missing word ids", () => {
    expect(
      validateAiLine(line, {
        lineId: "line_001",
        original: "Anh nhớ em",
        translationEn: "I miss you.",
        words: [{ id: 0, meaning: "I" }],
      }),
    ).toBeNull();
    expect(
      validateAiLine(line, {
        lineId: "line_001",
        translationEn: "I miss you every day.",
        words: [
          { id: 0, text: "Anh", meaning: "I" },
          { id: 1, text: "nhớ", meaning: "miss" },
        ],
      }),
    ).toBeNull();
  });

  it("rejects a token echo that does not match the local lyric", () => {
    expect(
      validateAiLine(line, {
        lineId: "line_001",
        translationEn: "I miss you every day.",
        words: [
          { id: 0, text: "Anh", meaning: "I" },
          { id: 1, text: "nho", meaning: "miss" },
          { id: 2, text: "em", meaning: "you" },
          { id: 3, text: "mỗi", meaning: "every" },
          { id: 4, text: "ngày", meaning: "day" },
        ],
      }),
    ).toBeNull();
  });
});
