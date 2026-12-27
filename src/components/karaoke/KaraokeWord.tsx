"use client";

import type { LyricToken } from "@/lib/karaoke/types";
import { wordFillProgress } from "@/lib/karaoke/types";

type Props = {
  token: LyricToken;
  currentMs: number;
  showGloss: boolean;
  gloss?: string;
  selected?: boolean;
  speaking?: boolean;
  onTap: (token: LyricToken) => void;
};

/**
 * Progressive coral fill over the Vietnamese word based on audio clock progress.
 * Tap to hear AI pronounce the word.
 */
export function KaraokeWord({
  token,
  currentMs,
  showGloss,
  gloss,
  selected,
  speaking,
  onTap,
}: Props) {
  const progress = wordFillProgress(currentMs, token.startMs, token.endMs);
  const active = progress > 0 && progress < 1;
  const done = progress >= 1;

  return (
    <button
      type="button"
      onClick={() => onTap(token)}
      className={`inline-flex min-w-11 max-w-full flex-col items-center rounded-xl px-1.5 py-1 transition active:scale-[0.97] ${
        speaking
          ? "bg-coral/25 ring-2 ring-coral/50"
          : selected
            ? "bg-amber/20 ring-1 ring-coral/40"
            : "hover:bg-soft/80"
      }`}
      aria-label={`Hear ${token.text}`}
      title={`Hear “${token.text}”`}
      lang="vi"
    >
      <span className="relative inline-block text-2xl font-medium leading-snug tracking-tight">
        <span className={done ? "text-coral-ink" : "text-ink/75"}>{token.text}</span>
        {!done ? (
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 overflow-hidden whitespace-nowrap text-coral-ink"
            style={{ width: `${Math.round(progress * 1000) / 10}%` }}
          >
            {token.text}
          </span>
        ) : null}
        {active ? (
          <span className="sr-only">{Math.round(progress * 100)}% through word</span>
        ) : null}
      </span>
      {showGloss && gloss ? (
        <span className="mt-0.5 max-w-[6.5rem] truncate text-center text-xs leading-tight text-ink/75">
          {gloss}
        </span>
      ) : null}
      {speaking ? (
        <span className="mt-0.5 text-xs font-medium text-coral-ink">AI…</span>
      ) : null}
    </button>
  );
}
