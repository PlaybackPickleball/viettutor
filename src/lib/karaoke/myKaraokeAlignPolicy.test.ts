import { describe, expect, it } from "vitest";
import {
  MY_KARAOKE_ALIGN_GLOBAL_PER_DAY,
  MY_KARAOKE_ALIGN_PER_VIEWER_PER_DAY,
  MY_KARAOKE_ALIGN_UNBOUND_PER_DAY,
  myKaraokeAlignSettings,
  uploadExceedsLimit,
} from "./myKaraokeAlignPolicy";

describe("my karaoke align policy", () => {
  it("never runs Demucs or a model larger than tiny", () => {
    expect(myKaraokeAlignSettings()).toEqual({ isolateVocals: false, model: "tiny" });
  });

  it("keeps one viewer from using the whole daily align allowance", () => {
    expect(MY_KARAOKE_ALIGN_PER_VIEWER_PER_DAY).toBeLessThan(MY_KARAOKE_ALIGN_GLOBAL_PER_DAY);
    expect(MY_KARAOKE_ALIGN_UNBOUND_PER_DAY).toBeLessThan(MY_KARAOKE_ALIGN_GLOBAL_PER_DAY);
  });

  it("rejects an oversized declared upload before reading the body", () => {
    expect(uploadExceedsLimit("9000000", 8 * 1024 * 1024)).toBe(true);
    expect(uploadExceedsLimit("1000", 8 * 1024 * 1024)).toBe(false);
    expect(uploadExceedsLimit(null, 8 * 1024 * 1024)).toBe(false);
  });
});
