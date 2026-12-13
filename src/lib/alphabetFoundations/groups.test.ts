import { describe, expect, it } from "vitest";
import { ALPHABET_29_ORDER } from "@/lib/alphabetAudio";
import { ALPHABET_CHART_LETTERS, ALPHABET_CONTEXT_DIGRAPHS } from "./chart";
import {
  lettersCoveredByGroups,
  listAlphabetGroups,
  getAlphabetGroup,
} from "./groups";
import { scorePlacement, PLACEMENT_QUESTIONS } from "./placement";
import {
  alphabetOverallProgress,
  defaultAlphabetFoundations,
  parseAlphabetFoundations,
  resolveAlphabetContinue,
  savePlacementResult,
  touchAlphabetGroup,
  completeAlphabetGroup,
} from "./progress";
import { memoryStore } from "@/lib/experience/store";

describe("alphabet foundations data", () => {
  it("charts exactly the 29 traditional letters", () => {
    expect(ALPHABET_CHART_LETTERS).toHaveLength(29);
    expect(ALPHABET_CHART_LETTERS.map((l) => l.grapheme)).toEqual([...ALPHABET_29_ORDER]);
    expect(ALPHABET_CONTEXT_DIGRAPHS).toContain("qu");
    expect(ALPHABET_CONTEXT_DIGRAPHS).not.toContain("ă");
  });

  it("covers all 29 letters across seven reorderable groups", () => {
    const groups = listAlphabetGroups();
    expect(groups).toHaveLength(7);
    expect(groups.map((g) => g.id)).toEqual(["g1", "g2", "g3", "g4", "g5", "g6", "g7"]);
    const covered = new Set(lettersCoveredByGroups());
    for (const g of ALPHABET_29_ORDER) {
      expect(covered.has(g)).toBe(true);
    }
    expect(getAlphabetGroup("g1")?.polished).toBe(true);
    expect(getAlphabetGroup("g2")?.polished).toBe(true);
    expect(getAlphabetGroup("g3")?.polished).toBe(false);
  });

  it("flags missing word audio instead of inventing verified clips", () => {
    const g1 = getAlphabetGroup("g1")!;
    const ba = g1.words.find((w) => w.written === "ba");
    const ma = g1.words.find((w) => w.written === "ma");
    expect(ba?.nativePath).toMatch(/v006/);
    expect(ma?.audioStatus).toBe("tts_fallback");
    expect(ma?.nativePath).toBeNull();
  });

  it("placement never claims speaking mastery and can skip familiar groups", () => {
    const allCorrect: Record<string, string> = {};
    for (const q of PLACEMENT_QUESTIONS) {
      allCorrect[q.id] = q.correctId;
    }
    const result = scorePlacement(allCorrect, "2026-12-13T00:00:00.000Z");
    expect(result.noteEn).toMatch(/did not measure speaking/i);
    expect(result.familiarGroupIds.length).toBeGreaterThan(0);
    expect(result.startGroupId).not.toBe("g1");
  });

  it("keeps progress additive and resumes mid-group", () => {
    const store = memoryStore();
    expect(alphabetOverallProgress(defaultAlphabetFoundations()).started).toBe(false);
    touchAlphabetGroup(store, "g1", 2);
    const cont = resolveAlphabetContinue(parseAlphabetFoundations(store.getItem("ami-lingua.alphabet-foundations.v1")));
    expect(cont.ctaKind).toBe("resume");
    expect(cont.groupId).toBe("g1");
    completeAlphabetGroup(store, "g1");
    const after = resolveAlphabetContinue(
      parseAlphabetFoundations(store.getItem("ami-lingua.alphabet-foundations.v1")),
    );
    expect(after.groupId).toBe("g2");
    savePlacementResult(store, scorePlacement({ "p-g1": "ba" }));
    const placed = parseAlphabetFoundations(store.getItem("ami-lingua.alphabet-foundations.v1"));
    expect(placed.placement?.startGroupId).toBe("g2");
  });
});
