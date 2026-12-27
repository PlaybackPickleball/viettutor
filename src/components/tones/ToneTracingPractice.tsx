"use client";

import { ToneMarkAnimation } from "@/components/tones/ToneMarkAnimation";
import { ToneMarkTrace } from "@/components/tones/ToneMarkTrace";
import { getToneCard, type ToneId } from "@/lib/tones";

type Props = { toneId: ToneId };

/** Animated demo then learner trace. */
export function ToneTracingPractice({ toneId }: Props) {
  const card = getToneCard(toneId);
  if (!card) return null;

  return (
    <section className="space-y-4">
      <p className="font-display text-xl text-ink capitalize">
        {card.nameVi}
        <span className="font-sans text-base text-ink/75"> · {card.written}</span>
      </p>
      <ToneMarkAnimation
        strokePath={card.markStrokePath}
        markChar={card.markChar}
        guideEn={card.strokeGuideEn}
        accent={card.accentStroke}
        empty={card.id === "ngang"}
      />
      <ToneMarkTrace strokePath={card.markStrokePath} guideEn={card.strokeGuideEn} markLabel={card.nameVi} />
    </section>
  );
}
