import { describe, expect, it } from "vitest";
import {
  applyTranslatedLines,
  linesNeedingTranslate,
  normalizeGlosses,
} from "./applyTranslate";
import type { MyKaraokeLine } from "./types";

const base = (partial: Partial<MyKaraokeLine> & Pick<MyKaraokeLine, "id" | "textVi">): MyKaraokeLine => ({
  textEn: "",
  translationSource: "none",
  start: null,
  end: null,
  ...partial,
});

describe("normalizeGlosses", () => {
  it("pads and trims to VI word count", () => {
    expect(normalizeGlosses("Ai tìm ai", ["who", "seek"])).toEqual(["who", "seek", ""]);
    expect(normalizeGlosses("Ai tìm", ["who", "seek", "extra"])).toEqual(["who", "seek"]);
  });
});

describe("applyTranslatedLines", () => {
  it("fills line EN and word glosses", () => {
    const lines = [base({ id: "l0", textVi: "Ai tìm ai" })];
    const { lines: next, filled } = applyTranslatedLines(lines, [
      { i: 0, translationEn: "Who seeks whom", glosses: ["who", "seek", "whom"] },
    ]);
    expect(filled).toBe(1);
    expect(next[0]!.textEn).toBe("Who seeks whom");
    expect(next[0]!.wordGlosses).toEqual(["who", "seek", "whom"]);
    expect(next[0]!.translationSource).toBe("machine");
  });

  it("does not overwrite manual EN by default", () => {
    const lines = [
      base({
        id: "l0",
        textVi: "Ai tìm ai",
        textEn: "My paste",
        translationSource: "manual",
      }),
    ];
    const { lines: next } = applyTranslatedLines(lines, [
      { i: 0, translationEn: "Who seeks whom", glosses: ["who", "seek", "whom"] },
    ]);
    expect(next[0]!.textEn).toBe("My paste");
    expect(next[0]!.wordGlosses).toEqual(["who", "seek", "whom"]);
  });
});

describe("linesNeedingTranslate", () => {
  it("flags empty EN or incomplete glosses", () => {
    expect(
      linesNeedingTranslate([
        base({ id: "a", textVi: "Xin chào", textEn: "", translationSource: "none" }),
        base({
          id: "b",
          textVi: "Xin chào",
          textEn: "Hello",
          translationSource: "manual",
          wordGlosses: ["hi", "hello"],
        }),
      ]),
    ).toEqual([0]);
  });
});
