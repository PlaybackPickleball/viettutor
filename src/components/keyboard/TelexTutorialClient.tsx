"use client";

import Link from "next/link";
import { useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { QwertyDemo } from "@/components/keyboard/QwertyDemo";
import { TypingExerciseCard } from "@/components/keyboard/TypingExerciseCard";
import {
  TELEX_LETTERS,
  TELEX_TONE_EXAMPLES,
  TELEX_TONES,
  TYPING_CHALLENGE,
  TYPING_EXERCISES,
} from "@/lib/keyboard/lessons";

export function TelexTutorialClient() {
  const [demoId, setDemoId] = useState(TELEX_LETTERS[1]?.id ?? "aw");
  const demos = [...TELEX_LETTERS, ...TELEX_TONE_EXAMPLES];
  const demo = demos.find((item) => item.id === demoId) ?? demos[0]!;

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <BrandMark />
      <p className="quiet-label mt-5">Practice</p>
      <h1 className="mt-1 font-display text-3xl text-ink">Learn Vietnamese Typing</h1>
      <p className="mt-2 text-sm text-ink/75">
        Telex uses ordinary letter keys to make Vietnamese vowels and tone marks. Turn on a
        Vietnamese Telex keyboard, then practice here.
      </p>
      <Link href="/keyboard?from=/keyboard/telex" className="teacher-btn-secondary mt-4 min-h-12 w-full text-center">
        Keyboard setup
      </Link>

      <section className="ami-card mt-5 px-4 py-5">
        <h2 className="font-display text-2xl text-ink">Special letters</h2>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {TELEX_LETTERS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`min-h-12 w-full rounded-2xl px-3 py-2 text-left text-sm ${
                  demoId === item.id ? "bg-coral-deep text-paper" : "bg-soft text-ink"
                }`}
                onClick={() => setDemoId(item.id)}
              >
                <span className="font-medium">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="ami-card mt-4 px-4 py-5">
        <h2 className="font-display text-2xl text-ink">Tone marks</h2>
        <ul className="mt-3 space-y-2">
          {TELEX_TONES.map((tone) => (
            <li key={tone.key} className="flex min-h-12 items-center justify-between rounded-2xl bg-soft px-3">
              <span className="font-medium text-ink">{tone.key}</span>
              <span className="text-ink/75" lang="vi">
                {tone.name}
              </span>
            </li>
          ))}
        </ul>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {TELEX_TONE_EXAMPLES.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`min-h-12 w-full rounded-2xl px-3 py-2 text-left text-sm ${
                  demoId === item.id ? "bg-coral-deep text-paper" : "bg-soft text-ink"
                }`}
                onClick={() => setDemoId(item.id)}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4">
        <h2 className="font-display text-2xl text-ink">Watch the keys</h2>
        <div className="mt-3">
          <QwertyDemo telex={demo.telex} result={demo.result} />
        </div>
      </section>

      <div className="mt-6 space-y-4">
        <h2 className="font-display text-2xl text-ink">Practice</h2>
        {TYPING_EXERCISES.map((exercise, index) => (
          <TypingExerciseCard
            key={exercise.id}
            exercise={exercise}
            indexLabel={`Exercise ${index + 1}`}
          />
        ))}
        <TypingExerciseCard exercise={TYPING_CHALLENGE} indexLabel="Final challenge" />
      </div>
    </div>
  );
}
