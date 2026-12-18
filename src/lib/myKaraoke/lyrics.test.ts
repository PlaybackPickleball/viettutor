import { describe, expect, it } from "vitest";
import {
  findFirstChorusIndex,
  findTimedLineAt,
  lineFillProgress,
  lineHasWordTiming,
  parseEnhancedLyricBody,
  parseLrc,
  parsePlainLyrics,
  songHasTiming,
  withLineIds,
} from "./lyrics";
import { markNextLineAt } from "./sync";

describe("parsePlainLyrics", () => {
  it("keeps accents and repeated choruses as separate lines", () => {
    const rows = parsePlainLyrics(
      "Nhớ em nhiều\nNhớ em nhiều\nNgày mai người ta lấy chồng",
      "Miss you a lot\nMiss you a lot\n",
    );
    expect(rows).toHaveLength(3);
    expect(rows[0]!.textVi).toBe("Nhớ em nhiều");
    expect(rows[1]!.textVi).toBe("Nhớ em nhiều");
    expect(rows[0]!.textEn).toBe("Miss you a lot");
    expect(rows[2]!.textEn).toBe("");
    expect(rows.every((r) => r.start === null)).toBe(true);
  });
});

describe("parseLrc", () => {
  it("parses timed stamps and title (line timing only)", () => {
    const raw = `[ti:Test]
[offset:0]
[00:01.00]Xin chào
[00:03.50]Bạn ơi
untimed leftover`;
    const { lines, hasTiming, hasWordTiming, titleHint } = parseLrc(raw);
    expect(titleHint).toBe("Test");
    expect(hasTiming).toBe(true);
    expect(hasWordTiming).toBe(false);
    expect(lines.filter((l) => l.start != null)).toHaveLength(2);
    expect(lines[0]!.textVi).toBe("Xin chào");
    expect(lines[0]!.start).toBeCloseTo(1, 2);
    expect(lines[0]!.end).toBeCloseTo(3.5, 2);
    expect(lineHasWordTiming(lines[0]!)).toBe(false);
    expect(lines.some((l) => l.textVi === "untimed leftover" && l.start == null)).toBe(
      true,
    );
  });

  it("parses enhanced LRC word tags as real word timing", () => {
    const raw = `[00:01.00]Xin <00:01.40>chào <00:01.90>bạn
[00:03.00]ơi`;
    const { lines, hasWordTiming } = parseLrc(raw);
    expect(hasWordTiming).toBe(true);
    expect(lines[0]!.textVi).toBe("Xin chào bạn");
    expect(lines[0]!.words).toHaveLength(3);
    expect(lines[0]!.words![0]!.text).toBe("Xin");
    expect(lines[0]!.words![0]!.start).toBeCloseTo(1.0, 2);
    expect(lines[0]!.words![1]!.start).toBeCloseTo(1.4, 2);
    expect(lines[0]!.words![2]!.start).toBeCloseTo(1.9, 2);
    expect(lines[0]!.words![2]!.end).toBeCloseTo(3.0, 2);
  });
});

describe("parseEnhancedLyricBody", () => {
  it("does not invent words when there are no tags", () => {
    const r = parseEnhancedLyricBody("Xin chào bạn", 1);
    expect(r.hasWordTags).toBe(false);
    expect(r.words).toHaveLength(0);
  });
});

describe("lineFillProgress", () => {
  it("tracks real line clocks", () => {
    expect(lineFillProgress(1, 1, 3)).toBeCloseTo(0, 2);
    expect(lineFillProgress(2, 1, 3)).toBeCloseTo(0.5, 2);
    expect(lineFillProgress(3, 1, 3)).toBeCloseTo(1, 2);
  });
});

describe("sync + highlight", () => {
  it("marks next line without inventing word timings", () => {
    const lines = withLineIds(parsePlainLyrics("A\nB\nC"));
    const step1 = markNextLineAt(lines, 0, 1.2);
    expect(step1.lines[0]!.start).toBeCloseTo(1.2, 2);
    const step2 = markNextLineAt(step1.lines, step1.nextIndex, 2.5);
    expect(step2.lines[0]!.end).toBeCloseTo(2.5, 2);
    expect(step2.lines[1]!.start).toBeCloseTo(2.5, 2);
    expect(songHasTiming(step2.lines)).toBe(true);
    expect(findTimedLineAt(step2.lines, 1.5)?.textVi).toBe("A");
    expect(findTimedLineAt(step2.lines, 2.6)?.textVi).toBe("B");
    expect(step2.lines.every((l) => !lineHasWordTiming(l))).toBe(true);
  });

  it("finds first chorus by repeated text", () => {
    const lines = withLineIds(
      parsePlainLyrics("verse\nchorus here\nverse2\nchorus here"),
    );
    expect(findFirstChorusIndex(lines)).toBe(1);
  });
});
