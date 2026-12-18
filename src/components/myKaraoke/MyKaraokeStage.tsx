"use client";

import { useEffect, useRef } from "react";
import {
  findTimedLineAt,
  lineFillProgress,
  lineHasWordTiming,
  splitWords,
} from "@/lib/myKaraoke/lyrics";
import type { MyKaraokeLine, MyKaraokeWordTiming } from "@/lib/myKaraoke/types";
import { clamp01 } from "@/lib/karaoke/types";

type Props = {
  lines: MyKaraokeLine[];
  /** Audio position in seconds */
  currentSec: number;
  showEnglish: boolean;
  onTapWord: (word: string, line: MyKaraokeLine) => void;
};

function ProgressiveText({
  text,
  progress,
  active,
}: {
  text: string;
  progress: number;
  active: boolean;
}) {
  const p = clamp01(progress);
  const done = p >= 1;
  return (
    <span className="relative inline-block text-2xl font-medium leading-snug tracking-tight" lang="vi">
      <span className={done ? "text-coral" : active ? "text-ink/35" : "text-ink/40"}>{text}</span>
      {active && !done ? (
        <span
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 overflow-hidden whitespace-nowrap text-coral"
          style={{ width: `${Math.round(p * 1000) / 10}%` }}
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}

function WordChip({
  text,
  progress,
  activeLine,
  past,
  onTap,
}: {
  text: string;
  progress: number;
  activeLine: boolean;
  past: boolean;
  onTap: () => void;
}) {
  const p = activeLine ? clamp01(progress) : past ? 1 : 0;
  return (
    <button
      type="button"
      onClick={onTap}
      className="inline-flex max-w-full flex-col items-center rounded-xl px-1.5 py-1 transition hover:bg-soft/80 active:scale-[0.97]"
      aria-label={`Hear ${text}`}
      lang="vi"
    >
      <ProgressiveText text={text} progress={p} active={activeLine || past} />
    </button>
  );
}

/**
 * Catalog-like sing-along stage for My Karaoke.
 * - With real word timings (enhanced LRC): progressive coral fill per timed word/segment.
 * - With line timings only: progressive fill of the whole line — does not invent per-word clocks.
 * - Untimed: readable list, no fake highlights.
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
      <p className="mb-3 text-center text-[11px] text-ink/40">
        Lyrics follow the audio — tap a word to hear spoken practice
      </p>
      <ul className="space-y-6">
        {lines.map((line) => {
          const isActive = activeLine?.id === line.id;
          const timed = line.start != null && line.end != null;
          const past =
            timed && !isActive && currentSec >= (line.end as number);
          const lineProgress =
            timed && isActive
              ? lineFillProgress(currentSec, line.start as number, line.end as number)
              : past
                ? 1
                : 0;
          const useWords = lineHasWordTiming(line);

          return (
            <li
              key={line.id}
              data-line-id={line.id}
              className={`rounded-2xl px-2 py-3 transition ${
                isActive ? "bg-coral/10" : "bg-transparent"
              }`}
            >
              {useWords ? (
                <div className="flex flex-wrap items-end justify-center gap-x-1 gap-y-2">
                  {(line.words as MyKaraokeWordTiming[]).map((w) => {
                    const wp =
                      isActive
                        ? lineFillProgress(currentSec, w.start, w.end)
                        : past || (timed && currentSec >= w.end)
                          ? 1
                          : 0;
                    return (
                      <WordChip
                        key={w.id}
                        text={w.text}
                        progress={wp}
                        activeLine={isActive}
                        past={past || (timed && currentSec >= w.end)}
                        onTap={() => onTapWord(w.text, line)}
                      />
                    );
                  })}
                </div>
              ) : timed ? (
                <div className="flex flex-wrap items-end justify-center gap-x-1 gap-y-2">
                  {/* Whole-line progressive fill (real line clocks only). */}
                  <button
                    type="button"
                    className="rounded-xl px-1.5 py-1 text-left"
                    onClick={() => {
                      const first = splitWords(line.textVi)[0];
                      if (first) onTapWord(first, line);
                    }}
                  >
                    <ProgressiveText
                      text={line.textVi}
                      progress={lineProgress}
                      active={isActive || past}
                    />
                  </button>
                  <div className="flex w-full flex-wrap justify-center gap-1">
                    {splitWords(line.textVi).map((w, wi) => (
                      <button
                        key={`${line.id}-t-${wi}`}
                        type="button"
                        className="rounded-md px-1 text-[11px] text-ink/40 underline-offset-2 hover:text-coral hover:underline"
                        onClick={() => onTapWord(w, line)}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-end justify-center gap-x-1 gap-y-2" lang="vi">
                  {splitWords(line.textVi).map((w, wi) => (
                    <button
                      key={`${line.id}-u-${wi}`}
                      type="button"
                      className="rounded-xl px-1.5 py-1 text-2xl font-medium text-ink/70"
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
                    isActive ? "text-ink/70" : "text-ink/40"
                  }`}
                >
                  {line.textEn}
                  {line.translationSource === "machine" ? (
                    <span className="ml-1 text-[10px] uppercase tracking-wide text-ink/35">
                      machine
                    </span>
                  ) : null}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
