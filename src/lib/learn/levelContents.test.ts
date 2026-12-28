import { beforeEach, describe, expect, it, vi } from "vitest";
import { chapterCheckpoints, loadAdventureMap } from "./adventureMap";
import { levelContents } from "./levelContents";

beforeEach(() => {
  const saved = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { localStorage });
});

describe("levelContents", () => {
  it("describes every real level except songs, without teacher notes", () => {
    for (const chapter of loadAdventureMap().filter((c) => c.id !== "karaoke")) {
      for (const level of chapterCheckpoints(chapter).filter((c) => c.state !== "coming_soon")) {
        const { note, items } = levelContents(level.id);
        expect(note !== null || items.length > 0, level.id).toBe(true);
        expect(JSON.stringify(items), level.id).not.toMatch(/training|context\)|practice syllable/);
        expect(new Set(items.map((item) => item.vi)).size, level.id).toBe(items.length);
      }
    }
  });

  it("uses the tone lesson's meaning for the ma family", () => {
    expect(levelContents("w1-l04").items).toEqual([
      { vi: "ma", en: "ghost" },
      { vi: "mà", en: "but" },
    ]);
  });

  it("is empty for a level that does not exist", () => {
    expect(levelContents("nope")).toEqual({ note: null, items: [] });
  });
});
