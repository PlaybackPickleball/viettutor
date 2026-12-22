import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearTranslateHistory,
  deleteTranslateHistoryItem,
  loadTranslateHistory,
  saveTranslateHistoryItem,
} from "./history";

describe("quick translator history", () => {
  const memory = new Map<string, string>();

  beforeEach(() => {
    memory.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
    });
    vi.stubGlobal("window", {});
  });

  it("keeps the latest 20 translations and can delete them", () => {
    for (let i = 0; i < 22; i += 1) {
      saveTranslateHistoryItem({
        original: `câu ${i}`,
        translation: `sentence ${i}`,
        source: "vi",
        target: "en",
      });
    }
    const list = loadTranslateHistory();
    expect(list).toHaveLength(20);
    expect(list[0]?.original).toBe("câu 21");
    const afterDelete = deleteTranslateHistoryItem(list[0]!.id);
    expect(afterDelete).toHaveLength(19);
    expect(clearTranslateHistory()).toHaveLength(0);
  });
});
