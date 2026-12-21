import { describe, expect, it } from "vitest";
import { reuseEquivalentChoruses } from "./chorusReuse";
import type { MyKaraokeLine } from "./types";

function line(id: string, textVi: string, extra: Partial<MyKaraokeLine> = {}): MyKaraokeLine {
  return {
    id,
    textVi,
    textEn: "",
    translationSource: "none",
    start: null,
    end: null,
    ...extra,
  };
}

const translated = {
  textEn: "I miss you every day.",
  translationSource: "machine" as const,
  phraseGlosses: [
    { start: 0, end: 0, textEn: "I" },
    { start: 1, end: 1, textEn: "miss" },
    { start: 2, end: 2, textEn: "you" },
    { start: 3, end: 4, textEn: "every day" },
  ],
};

describe("reuseEquivalentChoruses", () => {
  it("reuses a chorus when the neighboring lines match", () => {
    const lines = [
      line("a", "Mở đầu"),
      line("b", "Anh nhớ em mỗi ngày", translated),
      line("c", "Điệp khúc"),
      line("d", "Mở đầu"),
      line("e", "Anh nhớ em mỗi ngày"),
      line("f", "Điệp khúc"),
    ];
    const { lines: next, reused } = reuseEquivalentChoruses(lines);
    expect(reused).toBe(1);
    expect(next[4]!.textEn).toBe("I miss you every day.");
    expect(next[4]!.phraseGlosses?.[0]?.textEn).toBe("I");
  });

  it("does not reuse a line when the surrounding context differs", () => {
    const lines = [
      line("a", "Anh nhớ em mỗi ngày", translated),
      line("b", "Em đi rồi"),
      line("c", "Anh nhớ em mỗi ngày"),
      line("d", "Anh ở lại"),
    ];
    const { reused, lines: next } = reuseEquivalentChoruses(lines);
    expect(reused).toBe(0);
    expect(next[2]!.textEn).toBe("");
  });
});
