/**
 * Phase 2 — experimental Vietnamese tone analysis (Southern-first).
 * Server assess path still withholds numerical scores.
 * Client coach uses lib/pronunciation/pitchCompare for local heuristic contours.
 */

import { HEURISTIC_ASSESSMENT_LABEL } from "@/lib/pronunciation/coachTypes";

export type ToneAnalysisResult = {
  status: "not_validated" | "unavailable" | "unreliable";
  toneScore: null;
  tip: string;
  experimentalLabel: string;
};

/**
 * Server-side stub: F0 compare runs in the browser coach.
 * Until native-speaker validation, always withhold numerical tone scores.
 */
export function analyzeToneExperimental(_args: {
  referenceAudio?: ArrayBuffer;
  studentAudio?: ArrayBuffer;
  expectedText: string;
  dialect: "southern" | "northern";
}): ToneAnalysisResult {
  return {
    status: "not_validated",
    toneScore: null,
    tip: "Tone contour analysis is heuristic on-device and not shown as a score yet.",
    experimentalLabel: HEURISTIC_ASSESSMENT_LABEL,
  };
}
