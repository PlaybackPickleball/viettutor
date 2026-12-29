import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cameFrom,
  forgetTabPage,
  recordScroll,
  recordVisit,
  requestScrollRestore,
  tabTarget,
  takeScrollRestore,
} from "./memory";
import { isImmersive, tabForPath } from "./tabs";

beforeEach(() => {
  const mem = new Map<string, string>();
  vi.stubGlobal("window", {
    sessionStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, v),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("tabs", () => {
  it("keeps each screen under one tab", () => {
    expect(tabForPath("/")).toBe("home");
    expect(tabForPath("/alphabet/g/g1")).toBe("learn");
    expect(tabForPath("/danh-van/path/w0-l01")).toBe("learn");
    expect(tabForPath("/danh-van/review")).toBe("practice");
    expect(tabForPath("/vocab")).toBe("practice");
    expect(tabForPath("/vocab/pack/u4-l01")).toBe("learn");
    expect(tabForPath("/studio/a/hear")).toBe("practice");
    expect(tabForPath("/practice/tutor")).toBe("practice");
    expect(tabForPath("/sing/my/new")).toBe("karaoke");
    expect(tabForPath("/profile")).toBeNull();
  });

  it("hides the tab bar in lessons and players only", () => {
    for (const path of [
      "/alphabet/g/g1",
      "/learn/u1-l01",
      "/danh-van/review",
      "/sing/my/abc",
      "/sing/hat-mua",
      "/practice/tutor/live",
    ])
      expect(isImmersive(path), path).toBe(true);
    for (const path of [
      "/",
      "/learn",
      "/alphabet",
      "/dau-thanh",
      "/sentences/s-l01",
      "/sing",
      "/sing/my",
      "/sing/admin",
      "/practice/tutor",
      "/practice/tutor/recap",
    ])
      expect(isImmersive(path), path).toBe(false);
  });

  it("reopens the lesson after a visit to Translate, at the same scroll", () => {
    recordVisit("/learn");
    recordVisit("/alphabet/g/g1");
    recordScroll("/alphabet/g/g1", 240);
    recordVisit("/translate");
    const back = tabTarget("learn", "/translate");
    expect(back).toBe("/alphabet/g/g1");
    requestScrollRestore(back);
    expect(takeScrollRestore(back)).toBe(240);
    expect(takeScrollRestore(back)).toBeNull();
  });

  it("sends the active tab to its root and forgets finished lessons", () => {
    recordVisit("/alphabet/g/g1");
    expect(tabTarget("learn", "/alphabet/g/g1")).toBe("/learn");
    forgetTabPage("/alphabet/g/g1");
    expect(tabTarget("learn", "/translate")).toBe("/learn");
  });

  it("knows whether the parent is one step back", () => {
    recordVisit("/alphabet");
    recordVisit("/alphabet/g/g1");
    expect(cameFrom("/alphabet")).toBe(true);
    expect(cameFrom("/learn")).toBe(false);
  });
});
