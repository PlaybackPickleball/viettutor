"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { AlphabetIntro } from "@/components/alphabet/AlphabetIntro";
import { LetterTeachCard } from "@/components/alphabet/LetterTeachCard";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import { letterNameCue } from "@/lib/alphabetFoundations/letterSounds";
import {
  ALPHABET_CHART_LETTERS,
  ALPHABET_CONTEXT_DIGRAPHS,
} from "@/lib/alphabetFoundations/chart";
import { markChartOpened } from "@/lib/alphabetFoundations/progress";
import { browserStore } from "@/lib/experience/store";

export function AlphabetChartClient() {
  const [active, setActive] = useState(ALPHABET_CHART_LETTERS[0]?.grapheme ?? "a");
  const [nameError, setNameError] = useState<string | null>(null);
  const speakGen = useRef(0);

  useEffect(() => {
    markChartOpened(browserStore());
  }, []);

  const letter = ALPHABET_CHART_LETTERS.find((l) => l.grapheme === active) ?? ALPHABET_CHART_LETTERS[0]!;

  function selectLetter(grapheme: string) {
    const next = ALPHABET_CHART_LETTERS.find((l) => l.grapheme === grapheme);
    if (!next) return;
    setActive(grapheme);
    setNameError(null);
    const gen = ++speakGen.current;
    stopSpeaking();
    const nameCue = letterNameCue(next.grapheme);
    void speakVietnamese(nameCue?.text ?? next.letterNameVi, {
      nativePath: nameCue?.nativePath ?? undefined,
      preferNative: Boolean(nameCue?.nativePath),
    }).catch(() => {
      if (gen !== speakGen.current) return;
      stopSpeaking();
      setNameError("Couldn’t speak the letter name. Tap the letter again, or use Listen for the sound.");
    });
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <BrandMark href="/alphabet" />
          <p className="quiet-label mt-3">Reference · not a lesson</p>
          <h1 className="mt-1 font-display text-3xl text-ink">29 letters</h1>
          <p className="mt-2 text-sm text-ink/60">
            Tap a letter to hear its name · each card has the letter name and the spelling sound · ă/â
            are vowels, not tones
          </p>
        </div>
        <Link
          href="/alphabet"
          className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-ink/70 ring-1 ring-[#e8d9c8]"
        >
          Back
        </Link>
      </header>

      <div
        className="grid grid-cols-5 gap-2 sm:grid-cols-6"
        role="listbox"
        aria-label="Vietnamese alphabet"
      >
        {ALPHABET_CHART_LETTERS.map((l) => {
          const selected = l.grapheme === active;
          return (
            <button
              key={l.grapheme}
              type="button"
              role="option"
              aria-selected={selected}
              className={`rounded-2xl px-1 py-3 text-center transition ${
                selected ? "bg-coral/15 ring-2 ring-coral/40" : "bg-soft ring-1 ring-transparent"
              }`}
              onClick={() => selectLetter(l.grapheme)}
            >
              <span className="block font-display text-xl text-ink" lang="vi">
                {l.upper}
              </span>
              <span className="block text-xs text-ink/50" lang="vi">
                {l.lower}
              </span>
            </button>
          );
        })}
      </div>

      <LetterTeachCard grapheme={letter.grapheme} />
      {nameError ? (
        <p className="mt-3 text-sm text-amber" role="alert">
          {nameError}
        </p>
      ) : null}

      <section className="mt-6 text-sm text-ink/55">
        <p className="quiet-label">Not among the 29</p>
        <p className="mt-2">
          Multi-letter patterns in context:{" "}
          <span lang="vi">{ALPHABET_CONTEXT_DIGRAPHS.join(" · ")}</span>
        </p>
      </section>

      <div className="mt-6">
        <AlphabetIntro />
      </div>
    </div>
  );
}
