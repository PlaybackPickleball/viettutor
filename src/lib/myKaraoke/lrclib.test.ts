import { describe, expect, it } from "vitest";
import { rankLrclibHits, type LrclibHit } from "./lrclib";

function hit(partial: Partial<LrclibHit> & Pick<LrclibHit, "id" | "trackName">): LrclibHit {
  return {
    artistName: "",
    albumName: "",
    duration: null,
    plainLyrics: "plain",
    syncedLyrics: null,
    instrumental: false,
    ...partial,
  };
}

describe("rankLrclibHits", () => {
  it("prefers matching title, artist, duration, and synced lyrics", () => {
    const ranked = rankLrclibHits(
      [
        hit({ id: 1, trackName: "Other", artistName: "Someone", plainLyrics: "a" }),
        hit({
          id: 2,
          trackName: "Ngày Mai",
          artistName: "Tóc Tiên",
          duration: 237,
          syncedLyrics: "[00:01.00] line",
          plainLyrics: "line",
        }),
        hit({
          id: 3,
          trackName: "Ngay Mai",
          artistName: "Toc Tien",
          duration: 240,
          plainLyrics: "line",
        }),
      ],
      { title: "Ngày Mai", artist: "Tóc Tiên", durationSec: 237 },
    );
    expect(ranked[0]?.id).toBe(2);
  });
});
