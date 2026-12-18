import { describe, expect, it } from "vitest";
import { displayWordsForLine } from "./lyrics";
import { myKaraokeToKaraokeSong } from "./toKaraokeSong";
import type { MyKaraokeLine, MyKaraokeSongMeta } from "./types";

function baseSong(lines: MyKaraokeLine[]): MyKaraokeSongMeta {
  return {
    id: "my-test",
    title: "Test",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    audioFileName: "t.wav",
    audioMime: "audio/wav",
    durationSec: 10,
    byteSize: 100,
    permissionAck: true,
    lines,
    hasTiming: true,
  };
}

describe("displayWordsForLine", () => {
  it("prefers real enhanced-LRC word stamps", () => {
    const line: MyKaraokeLine = {
      id: "l1",
      textVi: "Xin chào bạn",
      textEn: "Hello you",
      translationSource: "manual",
      start: 1,
      end: 3,
      words: [
        { id: "w1", text: "Xin", start: 1, end: 1.4 },
        { id: "w2", text: "chào", start: 1.4, end: 1.9 },
        { id: "w3", text: "bạn", start: 1.9, end: 3 },
      ],
    };
    const words = displayWordsForLine(line);
    expect(words).toHaveLength(3);
    expect(words.every((w) => w.source === "lrc")).toBe(true);
    expect(words[1]!.start).toBeCloseTo(1.4, 2);
  });

  it("splits evenly across real line clocks when no word stamps", () => {
    const line: MyKaraokeLine = {
      id: "l2",
      textVi: "Ai tìm ai",
      textEn: "Who seeks whom",
      translationSource: "manual",
      start: 0,
      end: 3,
    };
    const words = displayWordsForLine(line);
    expect(words).toHaveLength(3);
    expect(words.every((w) => w.source === "display")).toBe(true);
    expect(words[0]!.start).toBeCloseTo(0, 2);
    expect(words[0]!.end).toBeCloseTo(1, 2);
    expect(words[2]!.end).toBeCloseTo(3, 2);
  });
});

describe("myKaraokeToKaraokeSong", () => {
  it("maps line EN under the phrase and per-word tokens for catalog stage", () => {
    const song = baseSong([
      {
        id: "l1",
        textVi: "Ai tìm ai",
        textEn: "Who seeks whom",
        translationSource: "manual",
        start: 1,
        end: 4,
      },
    ]);
    const doc = myKaraokeToKaraokeSong(song, "blob:audio");
    expect(doc.lines).toHaveLength(1);
    expect(doc.lines[0]!.translationEn).toBe("Who seeks whom");
    expect(doc.lines[0]!.tokens).toHaveLength(3);
    expect(doc.lines[0]!.tokens.map((t) => t.text)).toEqual(["Ai", "tìm", "ai"]);
    expect(doc.lines[0]!.tokens[0]!.startMs).toBe(1000);
    expect(doc.lines[0]!.tokens[2]!.endMs).toBe(4000);
    // Matching token counts → parallel glosses (not the whole sentence on every word)
    expect(doc.lines[0]!.tokens.map((t) => t.contextualEnglish)).toEqual([
      "Who",
      "seeks",
      "whom",
    ]);
    expect(doc.lines[0]!.tokens[1]!.toneMetadata.label).toBe("huyền");
  });

  it("does not invent parallel glosses when EN is a longer sentence", () => {
    const song = baseSong([
      {
        id: "l1",
        textVi: "Ai tìm ai",
        textEn: "Who seeks whom on empty streets",
        translationSource: "manual",
        start: 1,
        end: 4,
      },
    ]);
    const doc = myKaraokeToKaraokeSong(song, "blob:audio");
    for (const tok of doc.lines[0]!.tokens) {
      expect(tok.contextualEnglish).not.toBe("Who seeks whom on empty streets");
    }
  });
});
