import { describe, expect, it } from "vitest";
import { normalizeViWord, wordsMatch } from "@/lib/vi/feedback";
import { normalizeToBaseline } from "@/lib/tones/pitch";
import {
  HEURISTIC_ASSESSMENT_LABEL,
  MOCK_ASSESSMENT_LABEL,
} from "./coachTypes";
import {
  assessToneHeuristic,
  contourConfidence,
  dtwMeanCost,
  expectedToneIds,
  hzToSemitones,
  mockToneAssessment,
  resampleContour,
  templateForTone,
  verdictFromCost,
} from "./pitchCompare";

/** Synthetic rising sine-ish frames via constant Hz steps. */
function risingChannel(sampleRate: number, durationSec = 0.45): Float32Array {
  const n = Math.floor(sampleRate * durationSec);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const hz = 160 + t * 120; // rise ~160→214
    out[i] = 0.35 * Math.sin(2 * Math.PI * hz * t);
  }
  return out;
}

describe("Unicode / NFC honesty", () => {
  it("normalizes Vietnamese with NFC and keeps diacritics", () => {
    expect(normalizeViWord("  Má ")).toBe("má");
    expect(wordsMatch("má", "Má")).toBe(true);
    expect(wordsMatch("ma", "má")).toBe(false);
    expect(wordsMatch("mả", "mã")).toBe(false);
  });
});

describe("pitch normalize + DTW", () => {
  it("maps baseline Hz to ~0.5 on the relative scale", () => {
    const pts = normalizeToBaseline(
      [
        { t: 0, hz: 180 },
        { t: 0.1, hz: 180 },
      ],
      180,
    );
    expect(pts[0]!.y).toBeCloseTo(0.5, 2);
  });

  it("converts Hz to semitone offsets", () => {
    expect(hzToSemitones(200, 200)).toBeCloseTo(0, 5);
    expect(hzToSemitones(400, 200)).toBeCloseTo(12, 5);
  });

  it("reports low DTW cost for identical contours", () => {
    const a = templateForTone("ngang");
    expect(dtwMeanCost(a, a)).toBeLessThan(0.05);
  });

  it("reports higher DTW cost for opposing contours", () => {
    const flat = templateForTone("ngang");
    const rise = templateForTone("sac");
    expect(dtwMeanCost(flat, rise)).toBeGreaterThan(dtwMeanCost(flat, flat));
  });

  it("resamples to a fixed length", () => {
    expect(resampleContour(templateForTone("hoi"), 12)).toHaveLength(12);
  });
});

describe("scoring honesty", () => {
  it("mock assessment never invents numerical scores", () => {
    const mock = mockToneAssessment("sac");
    expect(mock.mode).toBe("mock");
    expect(mock.toneScore).toBeNull();
    expect(mock.phoneticScore).toBeNull();
    expect(mock.label).toBe(MOCK_ASSESSMENT_LABEL);
  });

  it("returns null scores and inconclusive for silence / unavailable pitch", () => {
    const silence = new Float32Array(8000);
    const result = assessToneHeuristic({
      toneId: "ngang",
      dialect: "southern",
      channel: silence,
      sampleRate: 16000,
    });
    expect(result.mode).toBe("heuristic");
    expect(result.toneScore).toBeNull();
    expect(result.phoneticScore).toBeNull();
    expect(result.verdict).toBe("inconclusive");
    expect(result.label).toBe(HEURISTIC_ASSESSMENT_LABEL);
    expect(result.tip).toMatch(/Unable to assess/i);
  });

  it("heuristic rising take stays null-scored (no fake %)", () => {
    const channel = risingChannel(16000);
    const result = assessToneHeuristic({
      toneId: "sac",
      dialect: "southern",
      channel,
      sampleRate: 16000,
      baselineHz: 180,
    });
    expect(result.toneScore).toBeNull();
    expect(result.phoneticScore).toBeNull();
    expect(result.mode).toBe("heuristic");
    // May be plausible or inconclusive depending on extractor — never a number.
    expect(["plausible", "unlikely", "inconclusive"]).toContain(result.verdict);
    expect(result.tip).not.toMatch(/\b\d{1,3}%\b/);
  });

  it("confidence gate forces inconclusive when low", () => {
    expect(verdictFromCost(0.1, 0.2)).toBe("inconclusive");
    expect(verdictFromCost(0.1, 0.8)).toBe("plausible");
    expect(verdictFromCost(0.5, 0.8)).toBe("unlikely");
    expect(verdictFromCost(0.25, 0.8)).toBe("inconclusive");
  });

  it("contourConfidence is zero for sparse / silent input", () => {
    expect(
      contourConfidence({ voicedRatio: 0.05, sampleCount: 2, dtwCost: 0.1 }),
    ).toBe(0);
  });
});

describe("feedback rules · Southern merger", () => {
  it("accepts hỏi/ngã either way for Southern expected set", () => {
    expect(expectedToneIds("hoi", "southern")).toEqual(["hoi", "nga"]);
    expect(expectedToneIds("nga", "southern")).toEqual(["hoi", "nga"]);
    expect(expectedToneIds("hoi", "northern")).toEqual(["hoi"]);
    expect(expectedToneIds("sac", "southern")).toEqual(["sac"]);
  });
});
