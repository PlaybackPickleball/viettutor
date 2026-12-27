import { afterEach, describe, expect, it, vi } from "vitest";
import { browserStore } from "@/lib/experience/store";
import {
  allDueReviewKeys,
  currentReviewSession,
  gradeReviewItem,
  loadReviewSources,
  markReviewed,
  remainingReviewKeys,
  REVIEW_SESSION_LIMIT,
  reviewCount,
  reviewItemFromKey,
} from "./queue";

function fakeStorage(seed: Record<string, string> = {}) {
  const mem = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => mem.get(key) ?? null,
    setItem: (key: string, value: string) => void mem.set(key, value),
    removeItem: (key: string) => void mem.delete(key),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  };
}

function install(seed: Record<string, string>) {
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("localStorage", fakeStorage(seed));
  vi.stubGlobal("sessionStorage", fakeStorage());
}

const DUE = "2020-01-01";

function skill(level = "learning") {
  return { exposures: 3, correct: 2, incorrect: 1, level, nextReviewAt: DUE, lastSeenAt: null };
}

function pathWith(ids: string[]) {
  return JSON.stringify({
    version: 1,
    dialect: "southern",
    xp: 0,
    streakDays: 0,
    lastPracticeDate: null,
    lessons: {},
    skills: Object.fromEntries(ids.map((id) => [id, skill()])),
    badges: [],
    updatedAt: DUE,
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("daily review queue", () => {
  it("walks five due items once each with a total that stays at five", () => {
    install({
      "ami-lingua.phonics-path.v1": pathWith(["letter-a", "letter-b", "letter-o", "vocab-bo", "tone-sac"]),
    });
    expect(reviewCount()).toBe(5);

    let session = currentReviewSession();
    const seen: string[] = [];
    while (remainingReviewKeys(session).length) {
      const key = remainingReviewKeys(session)[0]!;
      seen.push(key);
      expect(session.keys).toHaveLength(5);
      expect(session.doneKeys).toHaveLength(seen.length - 1);
      const item = reviewItemFromKey(key, loadReviewSources())!;
      gradeReviewItem(item, seen.length % 2 ? "know" : "again", browserStore());
      session = markReviewed(session, key);
      expect(reviewCount()).toBe(5 - seen.length);
    }
    expect(new Set(seen).size).toBe(5);
    expect(allDueReviewKeys(loadReviewSources())).toEqual([]);
  });

  it("resumes a half-finished session with the same total", () => {
    install({
      "ami-lingua.phonics-path.v1": pathWith(["letter-a", "letter-b", "letter-o"]),
    });
    const first = currentReviewSession();
    const key = first.keys[0]!;
    gradeReviewItem(reviewItemFromKey(key, loadReviewSources())!, "know", browserStore());
    markReviewed(first, key);

    const reopened = currentReviewSession();
    expect(reopened.keys).toEqual(first.keys);
    expect(reopened.doneKeys).toEqual([key]);
  });

  it("ignores a second grade for the same item", () => {
    install({ "ami-lingua.phonics-path.v1": pathWith(["letter-a", "letter-b"]) });
    const session = markReviewed(currentReviewSession(), "skill:letter-a");
    expect(markReviewed(session, "skill:letter-a").doneKeys).toEqual(["skill:letter-a"]);
  });

  it("counts a First 100 word once when several stores have it due", () => {
    install({
      "ami-lingua.phonics-path.v1": pathWith(["pack-v-001"]),
      "ami-lingua.vocab-pack.v1": JSON.stringify({
        version: 1,
        completedLessonIds: ["u4-l01"],
        words: { v001: { seen: 1, known: 1, again: 0, due: DUE, updatedAt: DUE } },
      }),
      "ami-lingua.vocab-mastery.v1": JSON.stringify({
        version: 1,
        completedLessonIds: ["u4-l01"],
        words: {
          v001: {
            vocabularyId: "v001",
            attempts: 1,
            reviewIntervalDays: 1,
            nextReviewAt: DUE,
            consecutiveSuccesses: 1,
          },
        },
        xpLedger: [],
        totalXp: 0,
      }),
    });
    expect(allDueReviewKeys(loadReviewSources())).toEqual(["pack:v001"]);
    gradeReviewItem(reviewItemFromKey("pack:v001", loadReviewSources())!, "know", browserStore());
    expect(allDueReviewKeys(loadReviewSources())).toEqual([]);
  });

  it("includes due family messages and saved words", () => {
    install({
      "ami-lingua.family-inbox.v1": JSON.stringify({
        version: 1,
        missions: { "heading-home": { completed: true, step: "done", reviewDueDate: DUE, reviewedAt: null } },
      }),
      "ami-lingua.vocab.v1": JSON.stringify([
        {
          id: "s1",
          expression: "thương",
          meaningEn: "to love",
          originalSentence: "",
          sourceLessonId: "quick-translate",
          savedAt: DUE,
          practiceCount: 0,
          reviewStatus: "new",
        },
      ]),
    });
    expect(allDueReviewKeys(loadReviewSources())).toEqual(["message:heading-home", "saved:s1"]);
    for (const key of ["message:heading-home", "saved:s1"]) {
      gradeReviewItem(reviewItemFromKey(key, loadReviewSources())!, "again", browserStore());
    }
    expect(reviewCount()).toBe(0);
  });

  it("caps one sitting and leaves the rest due", () => {
    const saved = Array.from({ length: REVIEW_SESSION_LIMIT + 3 }, (_, i) => ({
      id: `s${i}`,
      expression: `từ ${i}`,
      meaningEn: "word",
      originalSentence: "",
      sourceLessonId: "scan",
      savedAt: DUE,
      practiceCount: 0,
      reviewStatus: "new",
    }));
    install({ "ami-lingua.vocab.v1": JSON.stringify(saved) });
    expect(reviewCount()).toBe(REVIEW_SESSION_LIMIT);
    expect(allDueReviewKeys(loadReviewSources())).toHaveLength(REVIEW_SESSION_LIMIT + 3);
  });

  it("never shows an internal skill id, and leaves out skills with nothing to say", () => {
    install({
      "ami-lingua.phonics-path.v1": pathWith([
        "letter-a-circumflex",
        "phrase-xin-chao",
        "write-trace",
        "not-a-real-skill",
      ]),
    });
    const sources = loadReviewSources();
    const shown = allDueReviewKeys(sources).map((key) => reviewItemFromKey(key, sources)?.vi);
    expect([...shown].sort()).toEqual(["Xin chào", "â"].sort());
    expect(reviewCount()).toBe(2);
  });
});
