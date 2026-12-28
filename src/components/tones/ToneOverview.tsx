"use client";

import { useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { TonePitchGraph } from "@/components/tones/TonePitchGraph";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import { pitchPathFor, syllableAudioPath, TONE_CARDS, type ToneDialect } from "@/lib/tones";

type Props = {
  dialect: ToneDialect;
  onContinue: () => void;
};

/** Six tones side by side with sequential playback. */
export function ToneOverview({ dialect, onContinue }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function playSequence() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      for (const card of TONE_CARDS) {
        setActive(card.id);
        setPlayKey((k) => k + 1);
        const nativePath = syllableAudioPath(dialect, card.written);
        await speakVietnamese(card.utterance, {
          nativePath,
          preferNative: true,
        });
        await new Promise((r) => setTimeout(r, 280));
      }
    } catch {
      setFailed(true);
    } finally {
      setActive(null);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="space-y-4">
        <p className="text-ink/80">
          Vietnamese has six tones and five tone marks. The same letters with a different tone are a different
          word. Tap each one to hear it.
        </p>

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {TONE_CARDS.map((card) => {
            const on = active === card.id;
            return (
              <button
                key={card.id}
                type="button"
                className={`rounded-2xl px-1.5 py-3 text-center transition ${card.rowClass} ${
                  on ? "ring-2 ring-coral scale-[1.02]" : ""
                }`}
                onClick={async () => {
                  stopSpeaking();
                  setActive(card.id);
                  setPlayKey((k) => k + 1);
                  setFailed(false);
                  try {
                    await speakVietnamese(card.utterance, {
                      nativePath: syllableAudioPath(dialect, card.written),
                      preferNative: true,
                    });
                  } catch {
                    setFailed(true);
                  } finally {
                    setActive(null);
                  }
                }}
              >
                <span className="block text-lg" style={{ color: card.accentStroke }} aria-hidden>
                  {card.id === "ngang" ? "—" : card.markChar}
                </span>
                <span className="mt-0.5 block text-xs font-semibold capitalize text-ink">{card.nameVi}</span>
                <span className="mt-1 block font-hand text-xl" style={{ color: card.accentStroke }} lang="vi">
                  {card.written}
                </span>
                <span className="mt-0.5 block text-xs leading-tight text-ink/75">{card.meaningEn}</span>
              </button>
            );
          })}
        </div>

        <TonePitchGraph
          playKey={playKey}
          showNaturalPitch
          naturalLabel="Your normal voice"
          curves={TONE_CARDS.map((c) => ({
            path: pitchPathFor(c, dialect),
            color: active && active !== c.id ? `${c.accentStroke}55` : c.accentStroke,
            label: active === c.id ? c.nameVi : undefined,
          }))}
        />

        <button
          type="button"
          className="listen-btn w-full"
          disabled={busy}
          onClick={() => void playSequence()}
        >
          {busy ? "Playing…" : "Play all six"}
        </button>
        {failed ? (
          <p className="rounded-2xl bg-coral-soft px-4 py-3 text-sm font-medium text-ink" role="alert">
            The audio didn’t play. Tap a tone to try again, or continue without it.
          </p>
        ) : null}
      </div>
      <LessonAction>
        <button type="button" className="teacher-btn-primary w-full" onClick={onContinue}>
          Continue
        </button>
      </LessonAction>
    </>
  );
}
