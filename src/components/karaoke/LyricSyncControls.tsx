"use client";

import { useState } from "react";
import { formatLyricAdjustMs } from "@/lib/karaoke/lyricSync";

export type LyricSyncLine = {
  id: string;
  textVi: string;
  adjustMs: number;
};

type Props = {
  adjustMs: number;
  lines: LyricSyncLine[];
  onEarlier: () => void;
  onLater: () => void;
  onReset: () => void;
  onLineEarlier: (lineId: string) => void;
  onLineLater: (lineId: string) => void;
  onResetLines: () => void;
};

/** Compact lyric sync for phone karaoke: global nudge, then optional per-line drift. */
export function LyricSyncControls({
  adjustMs,
  lines,
  onEarlier,
  onLater,
  onReset,
  onLineEarlier,
  onLineLater,
  onResetLines,
}: Props) {
  const [openLines, setOpenLines] = useState(false);
  const lineDirty = lines.some((line) => line.adjustMs !== 0);

  return (
    <div className="mt-3 rounded-2xl bg-soft/70 px-3 py-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="teacher-btn-secondary min-h-12 whitespace-nowrap px-2 text-[13px]"
          onClick={onEarlier}
        >
          Lyrics earlier −
        </button>
        <button
          type="button"
          className="teacher-btn-secondary min-h-12 whitespace-nowrap px-2 text-[13px]"
          onClick={onLater}
        >
          Lyrics later +
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink" aria-live="polite">
          {formatLyricAdjustMs(adjustMs)}
        </p>
        <button
          type="button"
          className="teacher-btn-secondary min-h-11 px-4 text-sm"
          onClick={onReset}
          disabled={adjustMs === 0}
        >
          Reset
        </button>
      </div>
      <button
        type="button"
        className="mt-2 min-h-11 text-sm text-coral underline-offset-2 hover:underline"
        aria-expanded={openLines}
        onClick={() => setOpenLines((open) => !open)}
      >
        Edit Line Timing
      </button>
      {openLines ? (
        <div className="mt-2">
          <p className="text-xs leading-relaxed text-ink/55">
            Use this if the song slowly drifts. Each line moves on its own. The original timestamps
            stay saved.
          </p>
          <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">
            {lines.map((line) => (
              <li key={line.id} className="rounded-2xl bg-paper/80 px-3 py-2">
                <p className="text-sm text-ink" lang="vi">
                  {line.textVi}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    className="teacher-btn-secondary min-h-11 flex-1 px-2 text-xs"
                    onClick={() => onLineEarlier(line.id)}
                  >
                    Earlier −
                  </button>
                  <span className="w-16 text-center text-xs text-ink/60">
                    {formatLyricAdjustMs(line.adjustMs)}
                  </span>
                  <button
                    type="button"
                    className="teacher-btn-secondary min-h-11 flex-1 px-2 text-xs"
                    onClick={() => onLineLater(line.id)}
                  >
                    Later +
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="teacher-btn-secondary mt-2 min-h-11 w-full text-sm"
            onClick={onResetLines}
            disabled={!lineDirty}
          >
            Reset line timing
          </button>
        </div>
      ) : null}
    </div>
  );
}
