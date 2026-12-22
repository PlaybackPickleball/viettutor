import { describe, expect, it } from "vitest";
import {
  catalogAudioSecForLyricMs,
  catalogHighlightMs,
  formatLyricShift,
  importedAudioSecForLyricSec,
  importedOffsetToAdjustMs,
  nudgeCatalogAdjustMs,
  nudgeImportedOffsetMs,
} from "./lyricRetime";

describe("lyric retime", () => {
  it("moves catalog lyrics earlier and later without rewriting timestamps", () => {
    expect(nudgeCatalogAdjustMs(0, "earlier")).toBe(-250);
    expect(nudgeCatalogAdjustMs(-250, "later")).toBe(0);
    // Earlier means the highlight clock looks further into the lyric timeline.
    expect(catalogHighlightMs(10_000, 0, -250)).toBe(10_250);
    expect(catalogHighlightMs(10_000, -500, 250)).toBe(10_250);
    expect(catalogAudioSecForLyricMs(10_000, 0, -250)).toBeCloseTo(9.75, 5);
  });

  it("moves imported lyrics earlier and later on the highlight clock", () => {
    expect(nudgeImportedOffsetMs(0, "earlier")).toBe(250);
    expect(nudgeImportedOffsetMs(250, "later")).toBe(0);
    expect(importedOffsetToAdjustMs(250)).toBe(-250);
    expect(importedAudioSecForLyricSec(2, 250)).toBeCloseTo(1.75, 5);
    expect(formatLyricShift(-250)).toBe("Lyrics 0.25s earlier");
    expect(formatLyricShift(500)).toBe("Lyrics 0.50s later");
    expect(formatLyricShift(0)).toBe("Lyrics on time");
  });
});
