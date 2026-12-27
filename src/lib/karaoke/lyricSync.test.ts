import { describe, expect, it } from "vitest";
import { XIN_CHAO_BILINGUAL } from "./fixtures/xin-chao-bilingual";
import {
  applyKaraokeLineSync,
  applyMyKaraokeLineSync,
  formatLyricShift,
  importedOffsetToAdjustMs,
  shiftLoop,
} from "./lyricSync";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";

describe("lyric sync adjustment", () => {
  it("says which way the lyrics moved", () => {
    expect(formatLyricShift(-1250)).toBe("Lyrics 1.25s earlier");
    expect(formatLyricShift(500)).toBe("Lyrics 0.50s later");
    expect(formatLyricShift(0)).toBe("Lyrics on time");
    expect(formatLyricShift(-250, "")).toBe("0.25s earlier");
  });

  it("reads the offset imported songs already have saved", () => {
    expect(importedOffsetToAdjustMs(1250)).toBe(-1250);
    expect(importedOffsetToAdjustMs(undefined)).toBe(0);
  });

  it("moves a repeating line with the lyrics and never before the song starts", () => {
    expect(shiftLoop({ start: 2, end: 4 }, -250)).toEqual({ start: 1.75, end: 3.75 });
    expect(shiftLoop({ start: 0.1, end: 1 }, -250)).toEqual({ start: 0, end: 0.75 });
    expect(shiftLoop(null, 250)).toBeNull();
  });

  it("shifts a catalog line without changing the source timestamps", () => {
    const sourceStart = XIN_CHAO_BILINGUAL.lines[0]!.startMs;
    const shifted = applyKaraokeLineSync(XIN_CHAO_BILINGUAL, {
      [XIN_CHAO_BILINGUAL.lines[0]!.id]: 250,
    });
    expect(shifted.lines[0]!.startMs).toBe(sourceStart + 250);
    expect(shifted.lines[0]!.tokens[0]!.startMs).toBe(XIN_CHAO_BILINGUAL.lines[0]!.tokens[0]!.startMs + 250);
    expect(XIN_CHAO_BILINGUAL.lines[0]!.startMs).toBe(sourceStart);
  });

  it("shifts imported line and word clocks without changing the saved line", () => {
    const line: MyKaraokeLine = {
      id: "l1",
      textVi: "Xin chào",
      textEn: "",
      translationSource: "none",
      start: 2,
      end: 4,
      words: [{ id: "w1", text: "Xin", start: 2, end: 2.5 }],
    };
    const [shifted] = applyMyKaraokeLineSync([line], { l1: -250 });
    expect(shifted?.start).toBe(1.75);
    expect(shifted?.words?.[0]?.start).toBe(1.75);
    expect(line.start).toBe(2);
    expect(line.words?.[0]?.start).toBe(2);
  });
});
