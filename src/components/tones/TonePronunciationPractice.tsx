"use client";

import { PronunciationExercise } from "@/components/pronunciation/PronunciationExercise";
import type { ToneDialect, ToneId } from "@/lib/tones/types";

type Props = {
  toneId: ToneId;
  dialect: ToneDialect;
  baselineHz: number | null;
  onSkipSpeaking?: () => void;
};

/**
 * Exercise D — ÁMi Lingua pronunciation coach (Listen / Record / Results).
 * Local pitch heuristic for ngang / sắc / huyền; no Deepgram / no invented %.
 */
export function TonePronunciationPractice({
  toneId,
  dialect,
  baselineHz,
  onSkipSpeaking,
}: Props) {
  return (
    <PronunciationExercise
      toneId={toneId}
      dialect={dialect}
      baselineHz={baselineHz}
      allowMockPreview
      showSkipSpeaking={Boolean(onSkipSpeaking)}
      onSkipSpeaking={onSkipSpeaking}
    />
  );
}
