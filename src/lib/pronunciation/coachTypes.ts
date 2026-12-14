/**
 * Pronunciation coach assessment modes — always label clearly in UI.
 * Numeric phonetic/tone % stay null until a validated model ships.
 */

import type { ViAssessStatus } from "@/lib/vi/feedback";

export type AssessmentMode = "mock" | "heuristic" | "validated";

export type ContourVerdict = "plausible" | "unlikely" | "inconclusive";

/**
 * Deepgram transcript match — shown separately from pitch tip.
 * Never mapped to a pronunciation %; confidence is never a score.
 */
export type TranscriptMatchInfo = {
  match: boolean | null;
  status: ViAssessStatus;
  recognizedText: string | null;
  expectedText: string | null;
  tip: string | null;
  label: string;
};

export type CoachToneAssessment = {
  mode: AssessmentMode;
  /** Always null until a validated tone model ships. */
  toneScore: null;
  /** Always null — never invent phonetic % from STT or pitch. */
  phoneticScore: null;
  verdict: ContourVerdict;
  /**
   * Internal 0–1 confidence for inconclusive gating only.
   * Never displayed as pronunciation accuracy.
   */
  confidence: number;
  tip: string;
  /** Short badge copy for Results. */
  label: string;
  learnerPath: string | null;
  referencePath: string;
  voicedRatio: number;
  /**
   * Optional Deepgram word match (Phase 3).
   * Display Match / No match separately — never blend into pitch tip or %.
   */
  transcript?: TranscriptMatchInfo | null;
};

export const MOCK_ASSESSMENT_LABEL = "Mock assessment · UI preview";
/** Honest product label — local F0 heuristic, not a proprietary score. */
export const HEURISTIC_ASSESSMENT_LABEL = "Local pitch heuristic · not a pronunciation score";
export const VALIDATED_ASSESSMENT_LABEL = "Validated tone model";

/** Feature flag: opt-in PronunciationExercise on speak-compare / vocab. */
export const PRONUNCIATION_COACH_OPT_IN = true;

/**
 * On-device pitch coach scope for this pass: ngang / sắc / huyền, single syllables only.
 * Other tones stay listen + record + replay without a pitch grade.
 */
export const PITCH_COACH_TONE_IDS = ["ngang", "sac", "huyen"] as const;
export type PitchCoachToneId = (typeof PITCH_COACH_TONE_IDS)[number];

export function isPitchCoachTone(toneId: string): toneId is PitchCoachToneId {
  return (PITCH_COACH_TONE_IDS as readonly string[]).includes(toneId);
}
