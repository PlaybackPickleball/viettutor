import { describe, expect, it } from "vitest";
import {
  findFirstChorusIndex,
  findTimedLineAt,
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
  it("parses timed stamps and title", () => {
    const raw = `[ti:Test]
[offset:0]
[00:01.00]Xin chào
[00:03.50]Bạn ơi
untimed leftover`;
    const { lines, hasTiming, titleHint } = parseLrc(raw);
    expect(titleHint).toBe("Test");
    expect(hasTiming).toBe(true);
    expect(lines.filter((l) => l.start != null)).toHaveLength(2);
    expect(lines[0]!.textVi).toBe("Xin chào");
    expect(lines[0]!.start).toBeCloseTo(1, 2);
    expect(lines[0]!.end).toBeCloseTo(3.5, 2);
    expect(lines.some((l) => l.textVi === "untimed leftover" && l.start == null)).toBe(
      true,
    );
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
  });

  it("finds first chorus by repeated text", () => {
    const lines = withLineIds(
      parsePlainLyrics("verse\nchorus here\nverse2\nchorus here"),
    );
    expect(findFirstChorusIndex(lines)).toBe(1);
  });
});
