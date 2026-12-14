import { assessPronunciation } from "@/lib/services/speechService";
import type { PronunciationScorer, ScoreRequest, ScoreResult } from "./types";

/**
 * Product default: local compare / replay only.
 * Deepgram transcript match is product-off — never invents pronunciation quality scores.
 */
export class HonestCompareScorer implements PronunciationScorer {
  async score(request: ScoreRequest): Promise<ScoreResult> {
    const tooShort = request.durationMs < 280;
    const expected = (request.expectedText ?? request.grapheme).trim();

    const assessment = await assessPronunciation({
      expectedText: expected,
      durationMs: request.durationMs,
      lessonId: request.letterId,
      dialect: request.dialect ?? "southern",
      attemptNumber: request.attemptIndex + 1,
    });

    const hasTake = Boolean(request.audioBlob && request.audioBlob.size > 400 && !tooShort);

    return {
      simulated: false,
      scoringAvailable: false,
      dimension: tooShort ? "unscoreable" : "ok",
      tip:
        tooShort
          ? "That take was too short — say the sound clearly, then pause."
          : hasTake
            ? assessment.practiceTip ||
              "Listen to the teacher, play your take, and compare by ear. Transcript match is off — we will not invent a score."
            : assessment.practiceTip ||
              "Listen to the reference, compare your recording, and try again. We will not invent a pronunciation score.",
      passed: !tooShort && hasTake,
      quality: null,
      accuracyScore: null,
      experimentalLabel: "Local compare · not a pronunciation score",
      toneScore: null,
      evidence: tooShort
        ? "Take was too short to practice."
        : hasTake
          ? "Recording saved for replay — no transcript panel."
          : undefined,
    };
  }
}

export const honestCompareScorer: PronunciationScorer = new HonestCompareScorer();
