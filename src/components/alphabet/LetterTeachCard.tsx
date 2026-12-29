"use client";

import { useState } from "react";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import {
  cueForBlendPart,
  getLetterTeach,
  type AlphabetCue,
} from "@/lib/alphabetFoundations/letterSounds";

async function playCue(cue: AlphabetCue): Promise<void> {
  await speakVietnamese(cue.text, {
    nativePath: cue.nativePath ?? undefined,
    preferNative: Boolean(cue.nativePath),
  });
}

export function LetterTeachCard({
  grapheme,
  plain = false,
  chartAudio = false,
}: {
  grapheme: string;
  /** No card frame, for use inside a lesson card. */
  plain?: boolean;
  /** Alphabet chart: play đánh vần only; never offer the alphabet letter-name clip. */
  chartAudio?: boolean;
}) {
  const teach = getLetterTeach(grapheme, { forChart: chartAudio });
  const [active, setActive] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!teach) return null;

  async function run(label: string, cue: AlphabetCue) {
    setError(null);
    setBusy(true);
    setActive(label);
    stopSpeaking();
    try {
      await playCue(cue);
    } catch {
      stopSpeaking();
      setError("The audio didn’t play. Tap the button to try again.");
    } finally {
      setBusy(false);
      setActive(null);
    }
  }

  async function playBlend() {
    if (!teach) return;
    setError(null);
    setBusy(true);
    stopSpeaking();
    try {
      for (const part of teach.blend.parts) {
        setActive(part);
        await playCue(cueForBlendPart(part, { forChart: chartAudio }));
      }
      setActive(teach.blend.word);
      // Whole word, not letter names joined together.
      await playCue(teach.blend.wordCue);
    } catch {
      stopSpeaking();
      setError("The audio didn’t play. Tap the button to try again.");
    } finally {
      setBusy(false);
      setActive(null);
    }
  }

  return (
    <div className={plain ? "mt-2" : "ami-card mt-4 px-4 py-5"} aria-live="polite">
      <p className="text-center font-display text-6xl text-ink" lang="vi">
        {teach.letter.upper} <span className="text-ink/75">{teach.letter.lower}</span>
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {chartAudio ? (
          <div className="rounded-2xl px-3 py-2">
            <span className="block text-xs text-ink/75">
              Name · <span lang="vi">Tên chữ</span>
            </span>
            <span className="font-display text-xl text-ink" lang="vi">
              {teach.nameCue.text}
            </span>
          </div>
        ) : (
          <CueButton
            label="Name"
            labelVi="Tên chữ"
            value={teach.nameCue.text}
            active={active === "name"}
            disabled={busy}
            onPlay={() => run("name", teach.nameCue)}
          />
        )}
        <CueButton
          label="Sound"
          labelVi="Đánh vần"
          value={teach.soundCue.text}
          active={active === "sound"}
          disabled={busy}
          onPlay={() => run("sound", teach.soundCue)}
        />
      </div>

      <button
        type="button"
        className="mt-2 flex w-full items-center justify-between gap-2 rounded-2xl bg-soft px-3 py-2 text-left disabled:opacity-70"
        disabled={busy}
        aria-label={`Play the blend ${teach.blend.word}`}
        onClick={() => void playBlend()}
      >
        <span>
          <span className="block text-xs text-ink/75">Blend · {teach.blend.meaningEn}</span>
          <span className="text-base text-ink" lang="vi">
            {teach.blend.parts.map((part, index) => (
              <span key={`${part}-${index}`}>
                {index > 0 ? " + " : null}
                <span className={active === part ? "rounded bg-coral-soft px-1 font-medium" : undefined}>{part}</span>
              </span>
            ))}{" "}
            →{" "}
            <span className={active === teach.blend.word ? "rounded bg-coral-soft px-1 font-medium" : "font-medium"}>
              {teach.blend.word}
            </span>
          </span>
        </span>
        <SpeakerIcon />
      </button>
      {!teach.soundCue.nativePath ? (
        <p className="mt-2 text-xs text-ink/75">The sound uses a synthetic voice.</p>
      ) : null}

      {teach.letter.grapheme === "q" ? (
        <p className="mt-3 text-sm text-ink/75">
          Q is a special case. It is taught with U as QU, and the spelling sound is quờ.
        </p>
      ) : null}
      {teach.letter.grapheme === "c" || teach.letter.grapheme === "k" ? (
        <p className="mt-3 text-sm text-ink/75">
          C and K share the basic sound cờ. C comes before a, o, u. K comes before e, ê, i.
        </p>
      ) : null}
      {teach.letter.grapheme === "i" || teach.letter.grapheme === "y" ? (
        <p className="mt-3 text-sm text-ink/75">
          I and Y are different letters. They can represent the same vowel sound, so spelling decides
          which one to write.
        </p>
      ) : null}
      {teach.letter.grapheme === "ă" || teach.letter.grapheme === "â" ? (
        <p className="mt-3 text-sm text-ink/75">
          {teach.letter.grapheme === "ă" ? "Ă" : "Â"} is its own vowel. It is not a tone mark on a, and
          â is not the letter ơ.
        </p>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-coral-ink" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function CueButton({
  label,
  labelVi,
  value,
  active,
  disabled,
  onPlay,
}: {
  label: string;
  labelVi: string;
  value: string;
  active: boolean;
  disabled: boolean;
  onPlay: () => void;
}) {
  return (
    <button
      type="button"
      className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left ring-1 disabled:opacity-70 ${
        active ? "bg-coral-soft ring-coral" : "bg-soft ring-transparent"
      }`}
      disabled={disabled}
      aria-label={`Play letter ${label.toLowerCase()} ${value}`}
      onClick={onPlay}
    >
      <span>
        <span className="block text-xs text-ink/75">
          {label} · <span lang="vi">{labelVi}</span>
        </span>
        <span className="font-display text-xl text-ink" lang="vi">
          {value}
        </span>
      </span>
      <SpeakerIcon />
    </button>
  );
}

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-coral-ink" fill="currentColor" aria-hidden>
      <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
    </svg>
  );
}
