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
 * Local pitch heuristic + optional Deepgram transcript match; no invented %.
 */
export function TonePronunciationPractice({ toneId, dialect, baselineHz }: Props) {
  return (
    <PronunciationExercise
      toneId={toneId}
      dialect={dialect}
      baselineHz={baselineHz}
      allowMockPreview
      enableTranscriptMatch
      itemId={`tone-say-${toneId}`}
    />
  );
}
