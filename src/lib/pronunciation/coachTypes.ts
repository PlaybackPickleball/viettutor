/**
 * Pronunciation coach assessment modes — always label clearly in UI.
 * Numeric phonetic/tone % stay null until a validated model ships.
 */

export type AssessmentMode = "mock" | "heuristic" | "validated";

export type ContourVerdict = "plausible" | "unlikely" | "inconclusive";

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
};

export const MOCK_ASSESSMENT_LABEL = "Mock assessment · UI preview";
export const HEURISTIC_ASSESSMENT_LABEL = "Heuristic pitch contour · not validated";
export const VALIDATED_ASSESSMENT_LABEL = "Validated tone model";
