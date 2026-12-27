"use client";

import { useEffect, useRef } from "react";
import {
  displayWordsForLine,
  findTimedLineAt,
  lineFillProgress,
} from "@/lib/myKaraoke/lyrics";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";
import { clamp01, wordFillProgress } from "@/lib/karaoke/types";

type Props = {
  lines: MyKaraokeLine[];
  /** Audio position in seconds */
  currentSec: number;
  showEnglish: boolean;
  onTapWord: (word: string, line: MyKaraokeLine) => void;
};

/**
 * Progressive coral fill over a Vietnamese word — same visual path as catalog KaraokeWord
 * (width clip on coral overlay from wordFillProgress).
 */
function KaraokeStyleWord({
  text,
  currentSec,
  startSec,
  endSec,
  lineActive,
  onTap,
}: {
  text: string;
  currentSec: number;
  startSec: number;
  endSec: number;
  lineActive: boolean;
  onTap: () => void;
}) {
  const currentMs = Math.round(currentSec * 1000);
  const startMs = Math.round(startSec * 1000);
  const endMs = Math.round(endSec * 1000);
  const progress = wordFillProgress(currentMs, startMs, endMs);
  const done = progress >= 1;
  const dim = !lineActive && progress <= 0;

  return (
    <button
      type="button"
      onClick={onTap}
      className="inline-flex min-w-11 max-w-full flex-col items-center rounded-xl px-1.5 py-1 transition hover:bg-soft/80 active:scale-[0.97]"
      aria-label={`Hear ${text}`}
      title={`Hear “${text}”`}
      lang="vi"
    >
      <span className="relative inline-block text-2xl font-medium leading-snug tracking-tight">
        <span className={done ? "text-coral-ink" : dim ? "text-ink/75" : "text-ink/75"}>{text}</span>
        {!done ? (
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 overflow-hidden whitespace-nowrap text-coral-ink"
            style={{ width: `${Math.round(clamp01(progress) * 1000) / 10}%` }}
          >
            {text}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/**
 * Catalog-like sing-along stage for My Karaoke.
 * Progressive word-by-word coral fill + auto-scroll (same look as BilingualKaraokeStage).
 * Real enhanced-LRC word stamps when present; otherwise even display split inside real line clocks.
 */
export function MyKaraokeStage({ lines, currentSec, showEnglish, onTapWord }: Props) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const activeLine = findTimedLineAt(lines, currentSec);

  useEffect(() => {
    if (!activeLine) return;
    const el = scrollerRef.current?.querySelector(`[data-line-id="${activeLine.id}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeLine?.id]);

  return (
    <div
      ref={scrollerRef}
      className="ami-card max-h-[min(52vh,28rem)] overflow-y-auto scroll-smooth px-3 py-4"
    >
      <p className="mb-3 text-center text-xs text-ink/75">
        Tap any lyric word to hear spoken practice
      </p>
      <ul className="space-y-6">
        {lines.map((line) => {
          const isActive = activeLine?.id === line.id;
          const timed = line.start != null && line.end != null;
          const past = timed && !isActive && currentSec >= (line.end as number);
          const words = timed ? displayWordsForLine(line) : [];

          return (
            <li
              key={line.id}
              data-line-id={line.id}
              className={`rounded-2xl px-2 py-3 transition ${
                isActive ? "bg-coral/10" : "bg-transparent"
              }`}
            >
              {words.length ? (
                <div className="flex flex-wrap items-end justify-center gap-x-1 gap-y-2">
                  {words.map((w) => {
                    // Past lines: force full coral; future: zero fill via clock before start
                    const t = past ? w.end : isActive ? currentSec : Math.min(currentSec, w.start);
                    return (
                      <KaraokeStyleWord
                        key={w.id}
                        text={w.text}
                        currentSec={t}
                        startSec={w.start}
                        endSec={w.end}
                        lineActive={isActive || past}
                        onTap={() => onTapWord(w.text, line)}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap items-end justify-center gap-x-1 gap-y-2" lang="vi">
                  {line.textVi
                    .normalize("NFC")
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((w, wi) => (
                      <button
                        key={`${line.id}-u-${wi}`}
                        type="button"
                        className="rounded-xl px-1.5 py-1 text-2xl font-medium text-ink/75"
                        onClick={() => onTapWord(w, line)}
                      >
                        {w}
                      </button>
                    ))}
                </div>
              )}

              {showEnglish && line.textEn ? (
                <p
                  className={`mt-2 text-center text-base leading-snug ${
                    isActive ? "text-ink/75" : "text-ink/75"
                  }`}
                >
                  {line.textEn}
                  {line.translationSource === "machine" ? (
                    <span className="ml-1 text-xs uppercase tracking-wide text-ink/75">
                      machine
                    </span>
                  ) : null}
                </p>
              ) : null}

              {isActive && timed ? (
                <p className="mt-1 text-center text-xs text-ink/75">
                  {words.some((w) => w.source === "lrc")
                    ? "Word timing from your .lrc"
                    : "Word highlight paced across the line (display fill — not speech recognition)"}
                  {` · ${Math.round(lineFillProgress(currentSec, line.start as number, line.end as number) * 100)}% through line`}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
