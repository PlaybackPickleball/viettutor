import type { SpeechAssessmentRequest, SpeechAssessmentResult } from "./types";

/**
 * Modular speech assessment without cloud STT.
 * Deepgram /api/vi/assess is product-off — never invents phoneme/tone/accuracy scores.
 */
export async function assessPronunciation(
  req: SpeechAssessmentRequest,
): Promise<SpeechAssessmentResult> {
  if (req.durationMs < 250) {
    return {
      provider: "playback-only",
      scoringAvailable: false,
      suitableForAutoGrade: false,
      practiceTip: "That take was too short — say the word clearly, then pause.",
    };
  }

  return {
    provider: "playback-only",
    scoringAvailable: false,
    suitableForAutoGrade: false,
    practiceTip:
      "Listen to the reference, play your take, and compare by ear. Transcript match is off — we will not invent a pronunciation score.",
    experimentalLabel: "Local compare · not a pronunciation score",
  };
}
