import { describe, expect, it } from "vitest";
import {
  myKaraokeAlignSettings,
  uploadExceedsLimit,
} from "./myKaraokeAlignPolicy";

describe("my karaoke align policy", () => {
  it("never runs Demucs or a model larger than tiny", () => {
    expect(myKaraokeAlignSettings()).toEqual({ isolateVocals: false, model: "tiny" });
  });

  it("rejects an oversized declared upload before reading the body", () => {
    expect(uploadExceedsLimit("9000000", 8 * 1024 * 1024)).toBe(true);
    expect(uploadExceedsLimit("1000", 8 * 1024 * 1024)).toBe(false);
    expect(uploadExceedsLimit(null, 8 * 1024 * 1024)).toBe(false);
  });
});
