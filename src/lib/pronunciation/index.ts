export type {
  AverageReport,
  ErrorDimension,
  PronunciationScorer,
  ScoreRequest,
  ScoreResult,
} from "./types";
export { averageScores } from "./types";
export { MockPronunciationScorer } from "./mockScorer";
export { HonestCompareScorer, honestCompareScorer } from "./honestScorer";
export { pronunciationScorer } from "./mockScorer";
export type {
  AssessmentMode,
  CoachToneAssessment,
  ContourVerdict,
  TranscriptMatchInfo,
} from "./coachTypes";
export {
  HEURISTIC_ASSESSMENT_LABEL,
  MOCK_ASSESSMENT_LABEL,
  PITCH_COACH_TONE_IDS,
  PRONUNCIATION_COACH_OPT_IN,
  VALIDATED_ASSESSMENT_LABEL,
  isPitchCoachTone,
} from "./coachTypes";
export {
  assertFusionHonesty,
  fusePitchAndTranscript,
  transcriptMatchLabel,
} from "./coachFusion";
export {
  assessToneHeuristic,
  contourConfidence,
  dtwMeanCost,
  expectedToneIds,
  hzToSemitones,
  looksLikeSingleSyllable,
  mockToneAssessment,
  normalizeSamplesToSemitoneSeries,
  resampleContour,
  templateForTone,
  templateSvgPath,
  verdictFromCost,
} from "./pitchCompare";
