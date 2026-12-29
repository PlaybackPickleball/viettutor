import { afterEach, describe, expect, it, vi } from "vitest";
import { conversationOffer, lessonHref } from "./offers";
import { parseRevisit, revisitForSession, saveCorrection, saveMemoryItem, loadMemory, clearMemory } from "./memory";
import { phraseMatches } from "./practice";

afterEach(() => vi.unstubAllGlobals());

function stubStore() {
  const mem = new Map<string, string>();
  const store = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  };
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("localStorage", store);
}

describe("learning memory", () => {
  it("keeps only what the learner saved and picks at most two items to revisit", () => {
    stubStore();
    expect(loadMemory()).toEqual([]);
    saveCorrection({ said: "một cái cà phê", better: "một ly cà phê", why: "Drinks use ly." }, "cafe");
    saveMemoryItem({ better: "Lát nữa mình gọi bạn nha.", scenario: "free", why: "I'll call you later." });
    saveCorrection({ said: "một cái cà phê", better: "một ly cà phê", why: "Drinks use ly." }, "cafe");
    const revisit = revisitForSession();
    expect(revisit).toHaveLength(2);
    expect(revisit[0]?.better).toBe("một ly cà phê");
    expect(parseRevisit([{ better: "x".repeat(200), said: "a", profile: "secret" }, { nope: true }])).toEqual([
      { said: "a", better: "x".repeat(160), why: "" },
    ]);
    clearMemory();
    expect(loadMemory()).toEqual([]);
  });

  it("matches a typed correction and offers family conversation after family lessons", () => {
    expect(phraseMatches("Một ly cà phê!", "một ly cà phê")).toBe(true);
    expect(phraseMatches("một cái cà phê", "một ly cà phê")).toBe(false);
    expect(conversationOffer("u4-l01")?.label).toBe("Talk with Má");
    expect(conversationOffer("dinner-ma")?.href).toContain("role=mother");
    expect(lessonHref("u4-l01")).toBe("/vocab/pack/u4-l01");
    expect(conversationOffer("u2-l08")).toBeNull();
  });
});
