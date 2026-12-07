"use client";

import { PronunciationExercise } from "@/components/pronunciation/PronunciationExercise";
import type { ToneDialect, ToneId } from "@/lib/tones/types";

type Props = {
  toneId: ToneId;
  dialect: ToneDialect;
  baselineHz: number | null;
};

/**
 * Exercise D — ÁMi Lingua pronunciation coach (Listen / Record / Results).
 * Local pitch heuristic only; no invented numerical scores.
 */
export function TonePronunciationPractice({ toneId, dialect, baselineHz }: Props) {
  return (
    <PronunciationExercise
      toneId={toneId}
      dialect={dialect}
      baselineHz={baselineHz}
      allowMockPreview
    />
  );
}
