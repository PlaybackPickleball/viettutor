"use client";

import { useEffect, useRef, useState } from "react";
import { LocalMicRecorder } from "@/components/LocalMicRecorder";
import { WordGloss } from "@/components/phonics/WordGloss";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import type { PhonicsStep } from "@/lib/phonics";
import { sequenceLabel } from "@/lib/phonics";

type Props = {
  steps: PhonicsStep[];
  target?: string;
  meaningEn?: string;
  /** Called after the last part has actually been heard. */
  onComplete?: () => void;
  onAttempt?: () => void;
  /** Offered only after a failure. */
  onContinueWithoutAudio?: () => void;
};

export function SyllableBuilder({
  steps,
  target,
  meaningEn,
  onComplete,
  onAttempt,
  onContinueWithoutAudio,
}: Props) {
  const [index, setIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);

  useEffect(() => {
    run.current += 1;
    setIndex(null);
    setPlaying(false);
    setPlayed(false);
    setFailed(false);
    stopSpeaking();
    return () => {
      run.current += 1;
    };
  }, [steps]);

  async function play(from: number, to: number, slow: boolean) {
    const id = ++run.current;
    setFailed(false);
    setPlaying(true);
    onAttempt?.();
    try {
      for (let i = from; i <= to; i += 1) {
        setIndex(i);
        await speakVietnamese(steps[i]!.utterance, { slow });
        if (id !== run.current) return;
        if (i < to) await new Promise((r) => setTimeout(r, slow ? 380 : 180));
        if (id !== run.current) return;
      }
      if (to === steps.length - 1) {
        setPlayed(true);
        onComplete?.();
      }
    } catch {
      if (id === run.current) setFailed(true);
    } finally {
      if (id === run.current) setPlaying(false);
    }
  }

  function stop() {
    run.current += 1;
    stopSpeaking();
    setPlaying(false);
  }

  const last = steps.length - 1;

  return (
    <div className="flex flex-col gap-4">
      <div className="text-center">
        {target ? (
          <WordGloss
            vi={target}
            en={meaningEn}
            size="lg"
            viClassName="font-hand text-6xl font-medium text-ink"
            enClassName="text-base leading-snug text-ink/75"
          />
        ) : null}
        <p className="mt-1 text-sm text-ink/75" lang="vi">
          {sequenceLabel(steps)}
        </p>
      </div>

      <div
        className="flex flex-wrap justify-center gap-2"
        role="group"
        aria-label="Sounds in this word. Tap one to hear it."
      >
        {steps.map((step, i) => (
          <button
            key={`${step.display}-${i}`}
            type="button"
            onClick={() => void play(i, i, true)}
            className={`flex min-w-[3.5rem] max-w-[6rem] flex-col items-center rounded-2xl px-2.5 py-3 transition ${
              i === index ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink"
            }`}
          >
            <span className="font-hand text-2xl font-medium leading-none" lang="vi">
              {step.display}
            </span>
            <span className="mt-1 text-xs" lang="vi">
              {step.utterance}
            </span>
          </button>
        ))}
      </div>

      {failed ? (
        <div className="rounded-2xl bg-coral-soft px-4 py-3" role="alert">
          <p className="text-sm font-medium text-ink">The audio didn’t play.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="listen-btn" onClick={() => void play(0, last, false)}>
              Retry
            </button>
            {onContinueWithoutAudio ? (
              <button
                type="button"
                className="teacher-btn-secondary px-4 py-2 text-sm"
                onClick={() => {
                  stop();
                  onContinueWithoutAudio();
                }}
              >
                Continue without audio
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="listen-btn min-w-[8.5rem]"
            onClick={() => (playing ? stop() : void play(0, last, false))}
          >
            {playing ? "Stop" : played ? "Replay" : "Listen"}
          </button>
          <button
            type="button"
            className="teacher-btn-secondary px-4 py-2 text-sm"
            disabled={playing}
            onClick={() => void play(0, last, true)}
          >
            Slow
          </button>
        </div>
      )}

      <details className="rounded-2xl bg-soft px-4 py-2">
        <summary className="flex cursor-pointer items-center text-sm font-medium text-ink">
          Record yourself (optional)
        </summary>
        <div className="pb-2">
          <LocalMicRecorder label="Record this word" />
        </div>
      </details>
    </div>
  );
}
