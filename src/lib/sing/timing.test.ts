import { describe, expect, it } from "vitest";
import { getSong } from "./catalog";
import { findLineAt, findTokenAt } from "./timing";

describe("karaoke timing", () => {
  const song = getSong("practice_001")!;

  it("finds the active line from audio time", () => {
    expect(findLineAt(song.lines, 12.5)?.id).toBe("tl-0");
    expect(findLineAt(song.lines, 100)).toBeNull();
  });

  it("finds the active syllable token", () => {
    const hit = findTokenAt(song.lines, 12.5);
    expect(hit?.token.text).toBe("Em");
    const hit2 = findTokenAt(song.lines, 13.2);
    expect(hit2?.token.text).toBe("yêu");
  });

  it("recalculates after seek into a later token", () => {
    const line = findLineAt(song.lines, 14.0);
    expect(line?.id).toBe("tl-0");
    expect(findTokenAt(song.lines, 14.0)?.token.text).toBe("anh");
  });
});
