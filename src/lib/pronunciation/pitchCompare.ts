/**
 * Local pitch contour compare for the pronunciation coach (Phase 2).
 * Autocorrelation F0 → relative/semitone normalize → DTW → heuristic verdict.
 * Never invents numerical tone/phonetic percentages.
 */

import {
  contourToSvgPath,
  extractPitchContour,
  normalizeToBaseline,
  type PitchSample,
} from "@/lib/tones/pitch";
import { southernListeningAccepts } from "@/lib/tones/catalog";
import type { ToneDialect, ToneId } from "@/lib/tones/types";
import {
  HEURISTIC_ASSESSMENT_LABEL,
  MOCK_ASSESSMENT_LABEL,
  isPitchCoachTone,
  type CoachToneAssessment,
  type ContourVerdict,
} from "./coachTypes";

export type NormalizedPoint = { t: number; y: number };

/** Teaching templates in display space (y: 0 = high, 1 = low). */
const TEMPLATES: Record<ToneId, NormalizedPoint[]> = {
  ngang: [
    { t: 0, y: 0.5 },
    { t: 0.5, y: 0.5 },
    { t: 1, y: 0.5 },
  ],
  sac: [
    { t: 0, y: 0.62 },
    { t: 0.45, y: 0.42 },
    { t: 1, y: 0.22 },
  ],
  huyen: [
    { t: 0, y: 0.38 },
    { t: 0.5, y: 0.58 },
    { t: 1, y: 0.78 },
  ],
  hoi: [
    { t: 0, y: 0.42 },
    { t: 0.35, y: 0.68 },
    { t: 0.7, y: 0.48 },
    { t: 1, y: 0.32 },
  ],
  nga: [
    { t: 0, y: 0.48 },
    { t: 0.3, y: 0.28 },
    { t: 0.55, y: 0.42 },
    { t: 1, y: 0.2 },
  ],
  nang: [
    { t: 0, y: 0.42 },
    { t: 0.55, y: 0.7 },
    { t: 1, y: 0.88 },
  ],
};

const MIN_VOICED_RATIO = 0.12;
const MIN_SAMPLES = 4;
/** DTW mean cost below this → plausible (heuristic). */
const PLAUSIBLE_COST = 0.18;
/** Above this → unlikely; between → inconclusive unless confidence is high. */
const UNLIKELY_COST = 0.38;
const MIN_CONFIDENCE_FOR_DECISION = 0.45;

export function templateForTone(toneId: ToneId): NormalizedPoint[] {
  return TEMPLATES[toneId].map((p) => ({ ...p }));
}

export function templateSvgPath(toneId: ToneId): string {
  return contourToSvgPath(templateForTone(toneId));
}

/** Resample a contour to n evenly spaced points in t∈[0,1]. */
export function resampleContour(
  points: NormalizedPoint[],
  n = 24,
): NormalizedPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return Array.from({ length: n }, (_, i) => ({
      t: n === 1 ? 0 : i / (n - 1),
      y: points[0]!.y,
    }));
  }
  const sorted = [...points].sort((a, b) => a.t - b.t);
  const out: NormalizedPoint[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    let j = 0;
    while (j < sorted.length - 2 && sorted[j + 1]!.t < t) j += 1;
    const a = sorted[j]!;
    const b = sorted[Math.min(j + 1, sorted.length - 1)]!;
    const span = Math.max(1e-6, b.t - a.t);
    const u = Math.max(0, Math.min(1, (t - a.t) / span));
    out.push({ t, y: a.y + (b.y - a.y) * u });
  }
  return out;
}

/**
 * Classic DTW on 1-D y series; returns mean path cost in [0, ~1+].
 * Lower = closer contours.
 */
export function dtwMeanCost(a: NormalizedPoint[], b: NormalizedPoint[]): number {
  const A = resampleContour(a);
  const B = resampleContour(b);
  if (A.length === 0 || B.length === 0) return Number.POSITIVE_INFINITY;
  const n = A.length;
  const m = B.length;
  const INF = 1e9;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    Array.from({ length: m + 1 }, () => INF),
  );
  dp[0]![0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = Math.abs(A[i - 1]!.y - B[j - 1]!.y);
      dp[i]![j] =
        cost + Math.min(dp[i - 1]![j]!, dp[i]![j - 1]!, dp[i - 1]![j - 1]!);
    }
  }
  const pathLen = n + m;
  return dp[n]![m]! / pathLen;
}

export function expectedToneIds(
  toneId: ToneId,
  dialect: ToneDialect,
): ToneId[] {
  if (dialect === "southern") return southernListeningAccepts(toneId);
  return [toneId];
}

function tipFor(
  toneId: ToneId,
  verdict: ContourVerdict,
): string {
  if (verdict === "inconclusive") {
    return "Pitch wasn’t clear enough to judge — retry when ready (no grade for this take).";
  }
  if (verdict === "plausible") {
    switch (toneId) {
      case "ngang":
        return "Pitch stayed relatively steady — keep that level feel.";
      case "sac":
      case "nga":
        return "Rising contour looks plausible — listen once more to lock it in.";
      case "huyen":
      case "nang":
        return "Falling / low finish looks plausible — compare with the teacher take.";
      case "hoi":
        return "Dip-then-rise shape looks plausible (Southern hỏi/ngã may merge).";
      default:
        return "Contour looks plausible — keep practicing with the teacher audio.";
    }
  }
  switch (toneId) {
    case "ngang":
      return "Try keeping your voice steadier across the syllable.";
    case "sac":
    case "nga":
      return "Try rising toward the end of the syllable.";
    case "huyen":
      return "Try lowering your voice toward the end.";
    case "nang":
      return "Try a short, low finish.";
    case "hoi":
      return "Try a slight dip, then rise (Southern hỏi may sound closer to ngã).";
    default:
      return "Listen to the teacher take, then match the pitch shape.";
  }
}

/**
 * Confidence for gating only — not a pronunciation accuracy percentage.
 * Combines voiced coverage and sample density.
 */
export function contourConfidence(args: {
  voicedRatio: number;
  sampleCount: number;
  dtwCost: number;
}): number {
  if (
    !Number.isFinite(args.dtwCost) ||
    args.sampleCount < MIN_SAMPLES ||
    args.voicedRatio < MIN_VOICED_RATIO
  ) {
    return 0;
  }
  const coverage = Math.min(1, args.voicedRatio / 0.45);
  const density = Math.min(1, args.sampleCount / 16);
  const fit = Math.max(0, 1 - args.dtwCost / 0.55);
  return Math.max(0, Math.min(1, 0.35 * coverage + 0.25 * density + 0.4 * fit));
}

export function verdictFromCost(
  cost: number,
  confidence: number,
): ContourVerdict {
  if (
    !Number.isFinite(cost) ||
    confidence < MIN_CONFIDENCE_FOR_DECISION
  ) {
    return "inconclusive";
  }
  if (cost <= PLAUSIBLE_COST) return "plausible";
  if (cost >= UNLIKELY_COST) return "unlikely";
  // Ambiguous middle band → inconclusive rather than inventing a grade.
  return "inconclusive";
}

/** True when the utterance looks like one short syllable (pitch coach scope). */
export function looksLikeSingleSyllable(text: string | null | undefined): boolean {
  const raw = (text ?? "").normalize("NFC").trim();
  if (!raw) return true;
  if (/\s/.test(raw)) return false;
  // Rough: multi-syllable compounds without spaces still have 2+ vowel nuclei.
  const nuclei = raw.match(/[aăâeêioôơuưyáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]+/gi);
  return !nuclei || nuclei.length <= 1;
}

export function assessToneHeuristic(args: {
  toneId: ToneId;
  dialect: ToneDialect;
  channel: Float32Array;
  sampleRate: number;
  baselineHz?: number | null;
  /** Optional written form — multi-syllable skips pitch grade this pass. */
  utterance?: string | null;
}): CoachToneAssessment {
  const referencePath = templateSvgPath(args.toneId);

  // This pass: grade only ngang / sắc / huyền on single syllables.
  if (!isPitchCoachTone(args.toneId) || !looksLikeSingleSyllable(args.utterance)) {
    return {
      mode: "heuristic",
      toneScore: null,
      phoneticScore: null,
      verdict: "inconclusive",
      confidence: 0,
      tip: isPitchCoachTone(args.toneId)
        ? "Pitch tips for this pass cover single syllables only — replay and compare by ear, or try a shorter take."
        : "Local pitch tips for this pass cover ngang, sắc, and huyền only — replay and compare by ear, or Skip speaking.",
      label: HEURISTIC_ASSESSMENT_LABEL,
      learnerPath: null,
      referencePath,
      voicedRatio: 0,
    };
  }

  const contour = extractPitchContour(args.channel, args.sampleRate);
  const base = args.baselineHz ?? contour.baselineHz;

  if (!base || contour.voicedRatio < MIN_VOICED_RATIO || contour.samples.length < MIN_SAMPLES) {
    return {
      mode: "heuristic",
      toneScore: null,
      phoneticScore: null,
      verdict: "inconclusive",
      confidence: 0,
      tip: tipFor(args.toneId, "inconclusive"),
      label: HEURISTIC_ASSESSMENT_LABEL,
      learnerPath: null,
      referencePath,
      voicedRatio: contour.voicedRatio,
    };
  }

  const learnerPts = normalizeToBaseline(contour.samples, base);
  const learnerPath = contourToSvgPath(learnerPts);
  const ids = expectedToneIds(args.toneId, args.dialect);
  let bestCost = Number.POSITIVE_INFINITY;
  for (const id of ids) {
    const cost = dtwMeanCost(learnerPts, templateForTone(id));
    if (cost < bestCost) bestCost = cost;
  }

  const confidence = contourConfidence({
    voicedRatio: contour.voicedRatio,
    sampleCount: contour.samples.length,
    dtwCost: bestCost,
  });
  const verdict = verdictFromCost(bestCost, confidence);

  return {
    mode: "heuristic",
    toneScore: null,
    phoneticScore: null,
    verdict,
    confidence,
    tip: tipFor(args.toneId, verdict),
    label: HEURISTIC_ASSESSMENT_LABEL,
    learnerPath,
    referencePath,
    voicedRatio: contour.voicedRatio,
  };
}

/** UI-only mock assessment — illustrative overlays, no measured scores. */
export function mockToneAssessment(toneId: ToneId): CoachToneAssessment {
  return {
    mode: "mock",
    toneScore: null,
    phoneticScore: null,
    verdict: "inconclusive",
    confidence: 0,
    tip: "Mock assessment for UI preview — record to run local pitch compare.",
    label: MOCK_ASSESSMENT_LABEL,
    learnerPath: null,
    referencePath: templateSvgPath(toneId),
    voicedRatio: 0,
  };
}

/** Semitone offset of Hz relative to baseline (0 = baseline). */
export function hzToSemitones(hz: number, baselineHz: number): number {
  if (!baselineHz || baselineHz <= 0 || !hz || hz <= 0) return 0;
  return 12 * Math.log2(hz / baselineHz);
}

export function normalizeSamplesToSemitoneSeries(
  samples: PitchSample[],
  baselineHz: number,
): NormalizedPoint[] {
  return normalizeToBaseline(samples, baselineHz);
}
