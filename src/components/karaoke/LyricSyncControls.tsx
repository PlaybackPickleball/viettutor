"use client";

import { useEffect, useRef, useState } from "react";
import { formatLyricShift, LYRIC_SYNC_STEP_MS } from "@/lib/karaoke/lyricSync";

type Props = {
  /** Negative = lyrics earlier. Positive = lyrics later. */
  adjustMs: number;
  currentLine: string | null;
  lines: { id: string; textVi: string; adjustMs: number }[];
  onNudge: (deltaMs: number) => void;
  onReset: () => void;
  onNudgeLine: (lineId: string, deltaMs: number) => void;
  onResetLines: () => void;
};

/** Moves every lyric against the music, with one-line fixes for songs that drift. */
export function LyricSyncControls({
  adjustMs,
  currentLine,
  lines,
  onNudge,
  onReset,
  onNudgeLine,
  onResetLines,
}: Props) {
  const [openLines, setOpenLines] = useState(false);

  return (
    <div className="mt-3 rounded-2xl bg-soft/70 px-3 py-3">
      <div className="grid grid-cols-2 gap-2">
        <HoldButton label="Lyrics earlier" onNudge={() => onNudge(-LYRIC_SYNC_STEP_MS)} />
        <HoldButton label="Lyrics later" onNudge={() => onNudge(LYRIC_SYNC_STEP_MS)} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink" role="status">
          {formatLyricShift(adjustMs)}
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
      <p className="mt-1 text-sm text-ink/75">
        {currentLine ? (
          <>
            Now singing: <span lang="vi">{currentLine}</span>
          </>
        ) : (
          "No lyric at this moment"
        )}
      </p>
      <button
        type="button"
        className="text-link min-h-11 text-sm"
        aria-expanded={openLines}
        onClick={() => setOpenLines((open) => !open)}
      >
        Edit line timing
      </button>
      {openLines ? (
        <div>
          <p className="text-sm text-ink/75">
            Use this when only some lines are early or late. The song’s original times stay saved.
          </p>
          <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {lines.map((line) => (
              <li key={line.id} className="rounded-2xl bg-paper/80 px-3 py-2">
                <p className="text-sm text-ink" lang="vi">
                  {line.textVi}
                </p>
                <p className="text-xs text-ink/75">{formatLyricShift(line.adjustMs, "")}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <HoldButton
                    label="Earlier"
                    describe={line.textVi}
                    onNudge={() => onNudgeLine(line.id, -LYRIC_SYNC_STEP_MS)}
                  />
                  <HoldButton
                    label="Later"
                    describe={line.textVi}
                    onNudge={() => onNudgeLine(line.id, LYRIC_SYNC_STEP_MS)}
                  />
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="teacher-btn-secondary mt-2 min-h-11 w-full text-sm"
            onClick={onResetLines}
            disabled={!lines.some((line) => line.adjustMs)}
          >
            Reset line timing
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** A tap moves one step. Holding keeps moving; a scroll that starts here moves nothing. */
function HoldButton({ label, describe, onNudge }: { label: string; describe?: string; onNudge: () => void }) {
  const nudgeRef = useRef(onNudge);
  const timerRef = useRef<number | undefined>(undefined);
  const repeatedRef = useRef(false);

  useEffect(() => {
    nudgeRef.current = onNudge;
  });

  function stop() {
    window.clearTimeout(timerRef.current);
  }

  function repeat() {
    repeatedRef.current = true;
    nudgeRef.current();
    timerRef.current = window.setTimeout(repeat, 140);
  }

  useEffect(() => stop, []);

  return (
    <button
      type="button"
      className="teacher-btn-secondary min-h-12 select-none px-2 text-sm"
      style={{ WebkitTouchCallout: "none" }}
      aria-label={describe ? `${label}: ${describe}` : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        stop();
        repeatedRef.current = false;
        timerRef.current = window.setTimeout(repeat, 400);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (!repeatedRef.current) onNudge();
        repeatedRef.current = false;
      }}
    >
      {label}
    </button>
  );
}
