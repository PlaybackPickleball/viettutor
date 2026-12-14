import { describe, expect, it } from "vitest";
import {
  fromDeepgramTranscript,
  normalizeViWord,
  wordsMatch,
  type ViPronunciationFeedback,
} from "@/lib/vi/feedback";
import { normalizeToBaseline } from "@/lib/tones/pitch";
import {
  assertFusionHonesty,
  fusePitchAndTranscript,
  transcriptMatchLabel,
} from "./coachFusion";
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
    expect(result.tip).toMatch(/Pitch wasn’t clear enough|retry/i);
  });

  it("skips pitch grade for hỏi/ngã/nặng this pass", () => {
    const channel = risingChannel(16000);
    const result = assessToneHeuristic({
      toneId: "hoi",
      dialect: "southern",
      channel,
      sampleRate: 16000,
      baselineHz: 180,
    });
    expect(result.verdict).toBe("inconclusive");
    expect(result.toneScore).toBeNull();
    expect(result.tip).toMatch(/ngang|sắc|huyền/i);
  });

  it("skips pitch grade for multi-syllable utterances", () => {
    const channel = risingChannel(16000);
    const result = assessToneHeuristic({
      toneId: "sac",
      dialect: "southern",
      channel,
      sampleRate: 16000,
      baselineHz: 180,
      utterance: "xin chào",
    });
    expect(result.verdict).toBe("inconclusive");
    expect(result.tip).toMatch(/single syllable/i);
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

describe("Phase 3 fusion honesty", () => {
  const pitch = mockToneAssessment("sac");

  it("keeps toneScore / phoneticScore null when fusing a Match", () => {
    const dg = fromDeepgramTranscript({
      expected: "má",
      httpOk: true,
      transcript: "má",
      confidence: 0.92,
    });
    expect(dg.match).toBe(true);
    const fused = fusePitchAndTranscript(pitch, dg);
    expect(fused.toneScore).toBeNull();
    expect(fused.phoneticScore).toBeNull();
    expect(fused.transcript?.match).toBe(true);
    expect(transcriptMatchLabel(fused.transcript)).toBe("Match");
    // Pitch tip unchanged; match lives on transcript only.
    expect(fused.tip).toBe(pitch.tip);
    expect(fused.tip).not.toMatch(/Match|No match/i);
    expect(fused.transcript?.tip).toMatch(/Match/i);
    expect(fused.tip).not.toMatch(/\b\d{1,3}%\b/);
    expect(fused.transcript?.tip).not.toMatch(/\b\d{1,3}%\b/);
    expect(() => assertFusionHonesty(fused)).not.toThrow();
  });

  it("keeps Match separate from pitch on No match — never maps confidence to %", () => {
    const dg = fromDeepgramTranscript({
      expected: "má",
      httpOk: true,
      transcript: "ma",
      confidence: 0.88,
    });
    expect(dg.match).toBe(false);
    const fused = fusePitchAndTranscript(
      {
        ...pitch,
        mode: "heuristic",
        label: HEURISTIC_ASSESSMENT_LABEL,
        verdict: "plausible",
        tip: "Contour looks like sắc — heuristic only.",
      },
      dg,
    );
    expect(fused.toneScore).toBeNull();
    expect(fused.phoneticScore).toBeNull();
    expect(fused.verdict).toBe("plausible");
    expect(transcriptMatchLabel(fused.transcript)).toBe("No match");
    expect(fused.tip).toMatch(/Contour looks like/i);
    expect(fused.tip).not.toMatch(/No match/i);
    expect(fused.transcript?.tip).toMatch(/No match/i);
    // Confidence must not appear as a displayed score field.
    expect(fused).not.toHaveProperty("accuracyScore");
    expect(String(JSON.stringify(fused))).not.toMatch(/"toneScore":\s*\d/);
    expect(String(JSON.stringify(fused))).not.toMatch(/"phoneticScore":\s*\d/);
  });

  it("null transcript leaves pitch-only assessment with null scores", () => {
    const fused = fusePitchAndTranscript(pitch, null);
    expect(fused.transcript).toBeNull();
    expect(fused.toneScore).toBeNull();
    expect(fused.phoneticScore).toBeNull();
    expect(transcriptMatchLabel(fused.transcript)).toBeNull();
    expect(fused.label).toBe(MOCK_ASSESSMENT_LABEL);
  });

  it("low Deepgram confidence → Unavailable match, still null scores", () => {
    const dg = fromDeepgramTranscript({
      expected: "má",
      httpOk: true,
      transcript: "má",
      confidence: 0.1,
    });
    expect(dg.match).toBeNull();
    expect(dg.status).toBe("low_confidence");
    const fused = fusePitchAndTranscript(pitch, dg);
    expect(fused.toneScore).toBeNull();
    expect(fused.phoneticScore).toBeNull();
    expect(transcriptMatchLabel(fused.transcript)).toBe("Unavailable");
    expect(fused.transcript?.tip).not.toMatch(/\b\d{1,3}%\b/);
  });

  it("assertFusionHonesty rejects invented percentages", () => {
    const bad: typeof pitch = {
      ...pitch,
      tip: "You scored 87% on tone",
    };
    expect(() => assertFusionHonesty(bad)).toThrow(/percentage/i);

    const badTranscript = fusePitchAndTranscript(pitch, {
      status: "match",
      provider: "deepgram",
      scoringAvailable: false,
      suitableForAutoGrade: true,
      overallScore: null,
      accuracyScore: null,
      fluencyScore: null,
      expectedText: "má",
      recognizedText: "má",
      match: true,
      tip: "Match at 94% confidence",
      toneScore: null,
      toneStatus: "not_validated",
    } satisfies ViPronunciationFeedback);
    expect(() => assertFusionHonesty(badTranscript)).toThrow(/percentage/i);
  });
});
