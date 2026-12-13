import { afterEach, describe, expect, it, vi } from "vitest";
import {
  completePathLesson,
  defaultPathProgress,
  getPathLesson,
} from "@/lib/phonics/learningPath";
import { defaultJourneyProgress, resolveContinueLearning } from "@/lib/journey/progress";
import { defaultProgress } from "@/lib/progress";
import {
  RESUME_KEY,
  loadResume,
  needsHomePathChooser,
  resolveHomePrimary,
  touchDanhVanActivity,
  touchFamilyInboxActivity,
  touchGuidedActivity,
} from "./resume";
import { setInboxPathChoice } from "@/lib/familyInbox/progress";
import { memoryStore } from "./store";

function installBrowserStorage(seed: Record<string, string> = {}) {
  const mem = new Map(Object.entries(seed));
  const api = {
    getItem: (key: string) => (mem.has(key) ? mem.get(key)! : null),
    setItem: (key: string, value: string) => {
      mem.set(key, value);
    },
    removeItem: (key: string) => {
      mem.delete(key);
    },
    clear: () => mem.clear(),
    key: (index: number) => [...mem.keys()][index] ?? null,
    get length() {
      return mem.size;
    },
  };
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("localStorage", api);
  return mem;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("resume home primary", () => {
  it("shows path chooser for fresh learners; heritage chooses Family Inbox", () => {
    installBrowserStorage();
    const store = memoryStore();
    expect(needsHomePathChooser(store)).toBe(true);
    const soft = resolveHomePrimary(store, defaultPathProgress());
    expect(soft.track).toBe("guided");
    expect(soft.href).toBe("/learn/u1-l01");
    setInboxPathChoice(store, "heritage");
    expect(needsHomePathChooser(store)).toBe(false);
    const primary = resolveHomePrimary(store, defaultPathProgress());
    expect(primary.track).toBe("family_inbox");
    expect(primary.href).toMatch(/family-inbox/);
    expect(primary.ctaLabel).toMatch(/family message/i);
  });

  it("brand_new path choice leads to Alphabet without gating inbox", () => {
    const mem = installBrowserStorage();
    const store = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        mem.set(key, value);
      },
    };
    setInboxPathChoice(store, "brand_new");
    const primary = resolveHomePrimary(store, defaultPathProgress());
    expect(primary.track).toBe("alphabet");
    expect(primary.ctaLabel).toMatch(/Start Alphabet/i);
  });

  it("keeps active guided learners on guided — does not bounce them to alphabet", () => {
    const mem = installBrowserStorage();
    const store = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        mem.set(key, value);
      },
    };
    touchGuidedActivity(store, "u1-l01", 1);
    const primary = resolveHomePrimary(store, defaultPathProgress());
    expect(primary.track).toBe("guided");
    expect(primary.href).toBe("/learn/u1-l01");
  });

  it("after Đánh Vần Sound a, next is Letter b → ba when that track was last", () => {
    const mem = installBrowserStorage();
    const store = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        mem.set(key, value);
      },
    };

    let path = defaultPathProgress();
    path = completePathLesson(path, "w0-l01", 4, 4, false);
    expect(path.lessons["w0-l01"]?.completed).toBe(true);
    touchDanhVanActivity(store, "w0-l01", 0);

    const primary = resolveHomePrimary(store, path);
    expect(primary.track).toBe("danh_van");
    expect(primary.href).toBe("/danh-van/path/w0-l02");
    expect(primary.lessonTitle).toMatch(/Letter b/i);
    expect(getPathLesson("w0-l02")?.titleEn).toMatch(/ba/i);
    expect(primary.ctaKind).toBe("start_next");

    // Guided Xin chào must stay incomplete — Đánh Vần stamps do not finish it.
    const guided = resolveContinueLearning(defaultJourneyProgress(), defaultProgress(), path);
    expect(guided.lessonId).toBe("u1-l01");
  });

  it("resumes mid-lesson when exercise position is saved", () => {
    const mem = installBrowserStorage();
    const store = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        mem.set(key, value);
      },
    };
    touchDanhVanActivity(store, "w0-l01", 2);
    const primary = resolveHomePrimary(store, defaultPathProgress());
    expect(primary.ctaKind).toBe("resume");
    expect(primary.ctaLabel).toBe("Resume");
    expect(primary.href).toBe("/danh-van/path/w0-l01");
    expect(loadResume(store).lastViTrack).toBe("danh_van");
    expect(JSON.parse(mem.get(RESUME_KEY)!).danhVan.exerciseIndex).toBe(2);
  });

  it("keeps guided and Đánh Vần pointers separate", () => {
    const mem = installBrowserStorage();
    const store = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        mem.set(key, value);
      },
    };
    touchGuidedActivity(store, "u1-l01", 1);
    touchDanhVanActivity(store, "w0-l02", 0);
    const resume = loadResume(store);
    expect(resume.guided?.lessonId).toBe("u1-l01");
    expect(resume.danhVan?.lessonId).toBe("w0-l02");
    expect(resume.lastViTrack).toBe("danh_van");
  });

  it("resumes Family Inbox when that track was last", () => {
    const mem = installBrowserStorage();
    const store = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => {
        mem.set(key, value);
      },
    };
    touchFamilyInboxActivity(store, "dinner-ma", 2);
    const primary = resolveHomePrimary(store, defaultPathProgress());
    expect(primary.track).toBe("family_inbox");
    expect(primary.href).toContain("family-inbox");
    expect(loadResume(store).familyInbox?.lessonId).toBe("dinner-ma");
  });
});
