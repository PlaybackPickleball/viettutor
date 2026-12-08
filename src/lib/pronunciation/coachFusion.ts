/**
 * Phase 3 — fuse local pitch heuristic with optional Deepgram transcript match.
 * Match / No match stays separate from pitch tips. Never invents % from STT confidence.
 */

import type { ViPronunciationFeedback } from "@/lib/vi/feedback";
import type { CoachToneAssessment, TranscriptMatchInfo } from "./coachTypes";

/** Pure: attach transcript match beside pitch assessment; scores stay null. */
export function fusePitchAndTranscript(
  pitch: CoachToneAssessment,
  transcript: ViPronunciationFeedback | null | undefined,
): CoachToneAssessment {
  const base: CoachToneAssessment = {
    ...pitch,
    toneScore: null,
    phoneticScore: null,
  };

  if (!transcript) {
    return { ...base, transcript: null };
  }

  const info: TranscriptMatchInfo = {
    match: transcript.match,
    status: transcript.status,
    recognizedText: transcript.recognizedText,
    expectedText: transcript.expectedText,
    tip: transcript.tip || null,
    label: transcript.experimentalLabel ?? "Deepgram transcription match (not a pronunciation score)",
  };

  return {
    ...base,
    transcript: info,
  };
}

/**
 * Assert fusion honesty for tests / callers.
 * Deepgram confidence must never appear as a tone or phonetic percentage.
 */
export function assertFusionHonesty(assessment: CoachToneAssessment): void {
  if (assessment.toneScore !== null) {
    throw new Error("toneScore must remain null until a validated model ships");
  }
  if (assessment.phoneticScore !== null) {
    throw new Error("phoneticScore must remain null — never invent from STT");
  }
  if (assessment.tip && /\d{1,3}%/.test(assessment.tip)) {
    throw new Error("pitch tip must not show a percentage");
  }
  if (assessment.transcript?.tip && /\d{1,3}%/.test(assessment.transcript.tip)) {
    throw new Error("transcript tip must not show a percentage");
  }
}

/** UI helper: Match / No match / unavailable — never a numeric score. */
export function transcriptMatchLabel(
  info: TranscriptMatchInfo | null | undefined,
): "Match" | "No match" | "Unavailable" | null {
  if (!info) return null;
  if (info.match === true) return "Match";
  if (info.match === false) return "No match";
  return "Unavailable";
}
