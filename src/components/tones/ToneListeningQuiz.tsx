"use client";

import { useMemo, useState } from "react";
import { ToneQuestion, type ToneOutcome } from "@/components/tones/ToneQuestion";
import { southernListeningAccepts, TONE_CARDS, type ToneDialect, type ToneQuizQuestion } from "@/lib/tones";

type Props = {
  dialect: ToneDialect;
  /** `total` counts answered questions only, so it can be 0 when no audio played. */
  onComplete?: (correct: number, total: number) => void;
};

/** Listen and choose the tone. */
export function ToneListeningQuiz({ dialect, onComplete }: Props) {
  const items = useMemo<ToneQuizQuestion[]>(() => {
    const shuffled = [...TONE_CARDS].sort(() => Math.random() - 0.5);
    return shuffled.map((card) => {
      const others = TONE_CARDS.filter((c) => c.id !== card.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 2);
      return {
        id: `listen-${card.id}`,
        kind: "listen-choose",
        promptEn: "Which one do you hear?",
        toneId: card.id,
        audioUtterance: card.utterance,
        options: [card, ...others]
          .map((c) => ({ id: c.id, label: c.written, glossEn: c.nameVi }))
          .sort(() => Math.random() - 0.5),
        correctOptionId: card.id,
        acceptOptionIds: dialect === "southern" ? southernListeningAccepts(card.id) : [card.id],
        hintEn: `That was ${card.nameVi} (${card.written}).`,
      };
    });
  }, [dialect]);

  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const item = items[index];
  if (!item) return null;

  function next(outcome: ToneOutcome) {
    const updated = {
      correct: score.correct + (outcome === "correct" ? 1 : 0),
      total: score.total + (outcome === "ungraded" ? 0 : 1),
    };
    setScore(updated);
    if (index + 1 >= items.length) onComplete?.(updated.correct, updated.total);
    else setIndex(index + 1);
  }

  return (
    <>
      <p className="mb-2 text-sm text-ink/75">
        Question {index + 1} of {items.length}
      </p>
      <ToneQuestion
        key={item.id}
        question={item}
        dialect={dialect}
        last={index + 1 >= items.length}
        onNext={next}
      />
    </>
  );
}
