import { describe, expect, it } from "vitest";
import type { KaraokeSong } from "@/lib/karaoke/types";
import { alignRawToMyKaraokeLines, alignSongToMyKaraokeLines } from "./fromAlign";
import type { MyKaraokeLine } from "./types";

describe("alignSongToMyKaraokeLines", () => {
  it("maps ms tokens to My Karaoke seconds and keeps EN from previous", () => {
    const previous: MyKaraokeLine[] = [
      {
        id: "keep-me",
        textVi: "Xin chào",
        textEn: "Hello",
        translationSource: "manual",
        start: null,
        end: null,
      },
    ];
    const song = {
      id: "my-x",
      title: "t",
      artist: "My Karaoke",
      language: "vi" as const,
      audioUrl: "",
      durationMs: 2000,
      lines: [
        {
          id: "l0",
          songId: "my-x",
          textVi: "Xin chào",
          translationEn: "",
          startMs: 200,
          endMs: 1800,
          displayOrder: 0,
          tokens: [
            {
              id: "t0",
              lineId: "l0",
              text: "Xin",
              startMs: 200,
              endMs: 900,
              contextualEnglish: "hello",
              toneMetadata: { label: "ngang" as const },
            },
            {
              id: "t1",
              lineId: "l0",
              text: "chào",
              startMs: 900,
              endMs: 1800,
              contextualEnglish: "hello",
              toneMetadata: { label: "huyền" as const },
            },
          ],
        },
      ],
      translations: [],
      reviews: [],
      publishStatus: "needs_review" as const,
    } satisfies KaraokeSong;

    const lines = alignSongToMyKaraokeLines(song, previous);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.id).toBe("keep-me");
    expect(lines[0]!.textEn).toBe("Hello");
    expect(lines[0]!.start).toBeCloseTo(0.2, 3);
    expect(lines[0]!.words).toHaveLength(2);
    expect(lines[0]!.words![0]!.text).toBe("Xin");
    expect(lines[0]!.words![1]!.end).toBeCloseTo(1.8, 3);
  });
});

describe("alignRawToMyKaraokeLines", () => {
  it("maps raw align.json seconds", () => {
    const lines = alignRawToMyKaraokeLines({
      durationMs: 3000,
      lines: [
        {
          textVi: "Nhớ em nhiều",
          start: 0.5,
          end: 2.5,
          tokens: [
            { text: "Nhớ", start: 0.5, end: 1.1 },
            { text: "em", start: 1.1, end: 1.6 },
            { text: "nhiều", start: 1.6, end: 2.5 },
          ],
        },
      ],
    });
    expect(lines[0]!.words).toHaveLength(3);
    expect(lines[0]!.start).toBeCloseTo(0.5, 2);
    expect(lines[0]!.end).toBeCloseTo(2.5, 2);
  });
});
