import { describe, expect, it } from "vitest";
import {
  applyTranslatedLines,
  linesNeedingTranslate,
  MACHINE_TRANSLATION_NOTICE,
  normalizeGlosses,
  stripIncompleteEnglish,
} from "./applyTranslate";
import type { MyKaraokeLine } from "./types";

const base = (partial: Partial<MyKaraokeLine> & Pick<MyKaraokeLine, "id" | "textVi">): MyKaraokeLine => ({
  textEn: "",
  translationSource: "none",
  start: null,
  end: null,
  ...partial,
});

describe("MACHINE_TRANSLATION_NOTICE", () => {
  it("says machine English is not fully accurate", () => {
    expect(MACHINE_TRANSLATION_NOTICE).toMatch(/not 100% accurate/i);
    expect(MACHINE_TRANSLATION_NOTICE).toMatch(/might not make sense/i);
  });
});

describe("normalizeGlosses", () => {
  it("pads and trims to VI word count", () => {
    expect(normalizeGlosses("Ai tìm ai", ["who", "seek"])).toEqual(["who", "seek", ""]);
    expect(normalizeGlosses("Ai tìm", ["who", "seek", "extra"])).toEqual(["who", "seek"]);
  });
});

describe("applyTranslatedLines", () => {
  it("fills line EN and indexed phrase glosses", () => {
    const lines = [base({ id: "l0", textVi: "Bây giờ mình về nha." })];
    const { lines: next, filled } = applyTranslatedLines(lines, [
      {
        lineId: "l0",
        translationEn: "Let’s head home now.",
        phraseGlosses: [
          { start: 0, end: 1, textEn: "now" },
          { start: 2, end: 2, textEn: "we (in this context)" },
          { start: 3, end: 3, textEn: "go home" },
          { start: 4, end: 4, textEn: "softens the suggestion" },
        ],
      },
    ]);
    expect(filled).toBe(1);
    expect(next[0]!.textEn).toBe("Let’s head home now.");
    expect(next[0]!.phraseGlosses?.[0]).toEqual({ start: 0, end: 1, textEn: "now" });
    expect(next[0]!.translationSource).toBe("machine");
  });

  it("drops invalid gloss indexes and does not invent alignment", () => {
    const lines = [base({ id: "l0", textVi: "Bây giờ mình về nha." })];
    const { lines: next } = applyTranslatedLines(lines, [
      {
        lineId: "l0",
        translationEn: "Let’s head home now.",
        phraseGlosses: [{ start: 0, end: 99, textEn: "now" }],
      },
    ]);
    expect(next[0]!.textEn).toBe("Let’s head home now.");
    expect(next[0]!.phraseGlosses ?? []).toEqual([]);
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
      {
        lineId: "l0",
        translationEn: "Who seeks whom",
        phraseGlosses: [
          { start: 0, end: 0, textEn: "who" },
          { start: 1, end: 1, textEn: "seek" },
          { start: 2, end: 2, textEn: "whom" },
        ],
      },
    ]);
    expect(next[0]!.textEn).toBe("My paste");
    expect(next[0]!.phraseGlosses).toHaveLength(3);
  });
});

describe("stripIncompleteEnglish", () => {
  it("drops dictionary glosses when the line has no successful translation", () => {
    const next = stripIncompleteEnglish([
      base({
        id: "l0",
        textVi: "Bây giờ mình về nha.",
        phraseGlosses: [{ start: 3, end: 3, textEn: "to return / come home" }],
      }),
    ]);
    expect(next[0]!.phraseGlosses).toBeUndefined();
    expect(next[0]!.textEn).toBe("");
  });
});

describe("linesNeedingTranslate", () => {
  it("flags empty EN and keeps a translated line even when some glosses are missing", () => {
    expect(
      linesNeedingTranslate([
        base({ id: "a", textVi: "Xin chào", textEn: "", translationSource: "none" }),
        base({
          id: "b",
          textVi: "Xin chào",
          textEn: "Hello",
          translationSource: "machine",
          phraseGlosses: [{ start: 0, end: 0, textEn: "hello" }],
        }),
      ]),
    ).toEqual([0]);
  });
});
