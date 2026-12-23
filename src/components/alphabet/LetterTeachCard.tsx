"use client";

import { useState } from "react";
import { AudioStatusBadge } from "@/components/alphabet/AudioStatusBadge";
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

function soundStatusText(cue: AlphabetCue): string {
  if (cue.nativePath) return "Southern vowel recording · pending teacher review";
  return "Spelling-sound recording not available yet · synthetic voice";
}

export function LetterTeachCard({
  grapheme,
  chartAudio = false,
}: {
  grapheme: string;
  /** Alphabet chart: play đánh vần only; never offer the alphabet letter-name clip. */
  chartAudio?: boolean;
}) {
  const teach = getLetterTeach(grapheme, { alphabetClip: !chartAudio });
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
      setError("Audio didn’t play. The letter sound was not replaced with a different recording.");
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
        await playCue(cueForBlendPart(part, { alphabetClip: !chartAudio }));
      }
      setActive(teach.blend.word);
      // Whole word, not letter names joined together.
      await playCue(teach.blend.wordCue);
    } catch {
      stopSpeaking();
      setError("Audio didn’t play. The letter sound was not replaced with a different recording.");
    } finally {
      setBusy(false);
      setActive(null);
    }
  }

  const nameActive = active === "name";
  const soundActive = active === "sound";

  return (
    <section className="ami-card mt-4 px-4 py-5" aria-live="polite">
      <p className="text-center font-display text-6xl text-ink" lang="vi">
        {teach.letter.upper} <span className="text-ink/40">{teach.letter.lower}</span>
      </p>

      <div className="mt-5 space-y-3">
        {chartAudio ? (
          <div className="rounded-2xl bg-paper px-3 py-2">
            <p className="text-xs text-ink/50">Letter name · Tên chữ</p>
            <p className="font-display text-xl text-ink" lang="vi">
              {teach.nameCue.text}
            </p>
          </div>
        ) : (
          <>
            <CueRow
              label="Letter name · Tên chữ"
              value={teach.nameCue.text}
              active={nameActive}
              disabled={busy}
              onPlay={() => run("name", teach.nameCue)}
            />
            <AudioStatusBadge status={teach.nameCue.status} />
          </>
        )}
        <CueRow
          label="Đánh vần sound · Âm chữ"
          value={teach.soundCue.text}
          active={soundActive}
          disabled={busy}
          onPlay={() => run("sound", teach.soundCue)}
        />
        <p className="text-xs text-coral/90" role="status">
          {soundStatusText(teach.soundCue)}
        </p>
      </div>

      <div className="mt-5 rounded-2xl bg-soft px-3 py-3">
        <p className="text-sm text-ink" lang="vi">
          Blend it:{" "}
          {teach.blend.parts.map((part, index) => (
            <span key={`${part}-${index}`}>
              {index > 0 ? " + " : null}
              <span className={active === part ? "rounded bg-coral/20 px-1 font-medium" : undefined}>
                {part}
              </span>
            </span>
          ))}{" "}
          →{" "}
          <span className={active === teach.blend.word ? "rounded bg-coral/20 px-1 font-medium" : undefined}>
            {teach.blend.word}
          </span>
        </p>
        <p className="mt-1 text-sm text-ink/60">Meaning: {teach.blend.meaningEn}</p>
        <button
          type="button"
          className="teacher-btn-secondary mt-3"
          disabled={busy}
          onClick={() => void playBlend()}
        >
          Play the blend
        </button>
        <AudioStatusBadge status={teach.blend.wordCue.status} />
      </div>

      {teach.letter.grapheme === "q" ? (
        <p className="mt-3 text-sm text-ink/65">
          Q is a special case. It is taught with U as QU, and the spelling sound is quờ.
        </p>
      ) : null}
      {teach.letter.grapheme === "c" || teach.letter.grapheme === "k" ? (
        <p className="mt-3 text-sm text-ink/65">
          C and K share the basic sound cờ. C comes before a, o, u. K comes before e, ê, i.
        </p>
      ) : null}
      {teach.letter.grapheme === "i" || teach.letter.grapheme === "y" ? (
        <p className="mt-3 text-sm text-ink/65">
          I and Y are different letters. They can represent the same vowel sound, so spelling decides
          which one to write.
        </p>
      ) : null}
      {teach.letter.grapheme === "ă" || teach.letter.grapheme === "â" ? (
        <p className="mt-3 text-sm text-ink/65">
          {teach.letter.grapheme === "ă" ? "Ă" : "Â"} is its own vowel. It is not a tone mark on a, and
          â is not the letter ơ.
        </p>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-amber" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function CueRow({
  label,
  value,
  active,
  disabled,
  onPlay,
}: {
  label: string;
  value: string;
  active: boolean;
  disabled: boolean;
  onPlay: () => void;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl px-3 py-2 ${
        active ? "bg-coral/15 ring-2 ring-coral/40" : "bg-paper"
      }`}
    >
      <div>
        <p className="text-xs text-ink/50">{label}</p>
        <p className="font-display text-xl text-ink" lang="vi">
          {value}
        </p>
      </div>
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-coral text-white disabled:opacity-50"
        disabled={disabled}
        aria-label={`Play ${label} ${value}`}
        onClick={onPlay}
      >
        <span aria-hidden>🔊</span>
      </button>
    </div>
  );
}
