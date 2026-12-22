import { describe, expect, it } from "vitest";
import { XIN_CHAO_BILINGUAL } from "./fixtures/xin-chao-bilingual";
import {
  adjustMsToImportedOffset,
  applyKaraokeLineSync,
  applyMyKaraokeLineSync,
  formatLyricAdjustMs,
  importedOffsetToAdjustMs,
  lyricClockToAudioMs,
  nudgeLyricAdjustMs,
} from "./lyricSync";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";

describe("lyric sync adjustment", () => {
  it("moves lyrics a quarter second and formats the display", () => {
    expect(nudgeLyricAdjustMs(0, "earlier")).toBe(-250);
    expect(nudgeLyricAdjustMs(-1000, "earlier")).toBe(-1250);
    expect(nudgeLyricAdjustMs(250, "later")).toBe(500);
    expect(formatLyricAdjustMs(-1250)).toBe("−1.25s");
    expect(formatLyricAdjustMs(500)).toBe("+0.50s");
    expect(formatLyricAdjustMs(0)).toBe("0.00s");
  });

  it("keeps the imported earlier-offset convention", () => {
    expect(importedOffsetToAdjustMs(1250)).toBe(-1250);
    expect(adjustMsToImportedOffset(-500)).toBe(500);
  });

  it("seeks to the audio time after the adjustment", () => {
    expect(lyricClockToAudioMs(41800, -250)).toBe(41550);
    expect(lyricClockToAudioMs(41800, 500, -500)).toBe(41800);
  });

  it("shifts a catalog line without changing the source timestamps", () => {
    const sourceStart = XIN_CHAO_BILINGUAL.lines[0]!.startMs;
    const shifted = applyKaraokeLineSync(XIN_CHAO_BILINGUAL, {
      [XIN_CHAO_BILINGUAL.lines[0]!.id]: 250,
    });
    expect(shifted.lines[0]!.startMs).toBe(sourceStart + 250);
    expect(shifted.lines[0]!.tokens[0]!.startMs).toBe(
      XIN_CHAO_BILINGUAL.lines[0]!.tokens[0]!.startMs + 250,
    );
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
