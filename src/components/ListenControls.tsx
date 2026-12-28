"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { alphabetNativePathForGrapheme } from "@/lib/alphabetAudio";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";

type Props = {
  text: string;
  phoneticHint?: string;
  /** Verified native file under /public when available; 404 → TTS placeholder. */
  nativePath?: string | null;
  onListened?: () => void;
  /** Offered only after a failure. The caller moves on without recording success. */
  onContinueWithoutAudio?: () => void;
  /** Single speaker button for dense lists (tone rows, compare pairs). */
  compact?: boolean;
  className?: string;
};

export type ListenControlsHandle = {
  /** Same path as the Listen button (native → TTS → Web Speech). */
  play: (slow?: boolean) => Promise<void>;
};

/** Only one player sounds at a time, so starting one resets the other. */
let resetActive: (() => void) | null = null;

export const ListenControls = forwardRef<ListenControlsHandle, Props>(
  function ListenControls(
    { text, phoneticHint, nativePath, onListened, onContinueWithoutAudio, compact = false, className },
    ref,
  ) {
    const [playing, setPlaying] = useState<"normal" | "slow" | null>(null);
    const [failed, setFailed] = useState(false);
    const [played, setPlayed] = useState(false);
    const runId = useRef(0);
    const lastSlow = useRef(false);
    const resolvedNative =
      nativePath?.trim() || alphabetNativePathForGrapheme(text) || null;
    const playLatest = useRef<(slow?: boolean) => Promise<void>>(async () => undefined);
    const resetRef = useRef(() => {
      runId.current += 1;
      setPlaying(null);
    });

    useEffect(() => {
      const reset = resetRef.current;
      return () => {
        if (resetActive === reset) resetActive = null;
      };
    }, []);

    async function play(slow = false) {
      if (resetActive && resetActive !== resetRef.current) resetActive();
      resetActive = resetRef.current;
      const run = ++runId.current;
      lastSlow.current = slow;
      setFailed(false);
      setPlaying(slow ? "slow" : "normal");
      try {
        await speakVietnamese(text, {
          slow,
          phoneticHint,
          nativePath: resolvedNative ?? undefined,
          preferNative: Boolean(resolvedNative),
        });
        if (run !== runId.current) return;
        setPlayed(true);
        onListened?.();
      } catch {
        if (run !== runId.current) return;
        stopSpeaking();
        setFailed(true);
      } finally {
        if (run === runId.current) setPlaying(null);
      }
    }

    function stop() {
      resetRef.current();
      stopSpeaking();
    }

    playLatest.current = play;
    useImperativeHandle(ref, () => ({
      play: (slow = false) => playLatest.current(slow),
    }));

    if (compact) {
      return (
        <button
          type="button"
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper text-coral-ink shadow-sm ring-1 disabled:opacity-50 ${
            failed ? "ring-2 ring-coral-deep" : "ring-rule"
          } ${className ?? ""}`}
          disabled={playing !== null}
          aria-label={failed ? `Audio didn’t play. Retry ${text}` : `Play ${text}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void play(false);
          }}
        >
          {failed ? <RetryIcon /> : <SpeakerIcon />}
        </button>
      );
    }

    if (failed) {
      return (
        <div className={`w-full rounded-2xl bg-coral-soft px-4 py-4 text-center ${className ?? ""}`} role="alert">
          <p className="font-display text-base text-ink">The audio didn’t play.</p>
          <p className="mt-1 text-sm text-ink/80">
            {onContinueWithoutAudio
              ? "Your place is saved. Going on without audio won’t count this as heard."
              : "Check your connection and sound, then try again."}
          </p>
          <div className="mt-3 grid gap-2">
            <button type="button" className="listen-btn w-full" onClick={() => void play(lastSlow.current)}>
              <RetryIcon />
              Retry
            </button>
            {onContinueWithoutAudio ? (
              <button
                type="button"
                className="text-link w-full"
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
      );
    }

    return (
      <div className={`flex flex-wrap gap-2 ${className ?? ""}`}>
        <button
          type="button"
          className="listen-btn min-w-[8.5rem]"
          onClick={() => (playing === "normal" ? stop() : void play(false))}
        >
          {playing === "normal" ? <StopIcon /> : <SpeakerIcon />}
          {playing === "normal" ? "Stop" : played ? "Replay" : "Listen"}
        </button>
        <button
          type="button"
          className="teacher-btn-secondary px-4 py-2 text-sm"
          onClick={() => (playing === "slow" ? stop() : void play(true))}
        >
          {playing === "slow" ? "Stop" : "Slow"}
        </button>
      </div>
    );
  },
);

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
      <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}

function RetryIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
      <path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
