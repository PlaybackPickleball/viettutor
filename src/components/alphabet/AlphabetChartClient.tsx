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
            Each letter shows its name and its đánh vần sound · tap a letter to hear the name · ă/â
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

      <div className="overflow-hidden rounded-2xl ring-1 ring-[#e8d9c8]">
        <div className="grid grid-cols-[3.25rem_1fr_1fr] gap-2 bg-soft px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-ink/45">
          <span>Letter</span>
          <span>Letter name</span>
          <span>Đánh vần</span>
        </div>
        <div role="listbox" aria-label="Vietnamese alphabet" className="divide-y divide-[#efe3d4] bg-paper">
          {ALPHABET_CHART_LETTERS.map((l) => {
            const selected = l.grapheme === active;
            const sound = l.danhVanSound ?? "quờ";
            return (
              <button
                key={l.grapheme}
                type="button"
                role="option"
                aria-selected={selected}
                aria-label={`${l.upper} ${l.lower}, letter name ${l.letterNameVi}, đánh vần ${sound}`}
                className={`grid w-full grid-cols-[3.25rem_1fr_1fr] items-center gap-2 px-3 py-2.5 text-left transition ${
                  selected ? "bg-coral/15" : "bg-paper"
                }`}
                onClick={() => selectLetter(l.grapheme)}
              >
                <span className="font-display text-xl leading-none text-ink" lang="vi">
                  {l.upper}
                  <span className="ml-1 text-sm text-ink/45">{l.lower}</span>
                </span>
                <span className="text-sm text-ink" lang="vi">
                  {l.letterNameVi}
                </span>
                <span className="text-sm text-ink" lang="vi">
                  {sound}
                </span>
              </button>
            );
          })}
        </div>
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
