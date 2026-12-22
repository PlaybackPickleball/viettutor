"use client";

import { useEffect, useRef } from "react";

type Props = {
  shiftLabel: string;
  currentLine: string | null;
  shifted: boolean;
  onEarlier: () => void;
  onLater: () => void;
  onReset: () => void;
};

/** Earlier / later lyric timing. A tap moves 0.25s; holding the button keeps moving. */
export function LyricRetimeControls({
  shiftLabel,
  currentLine,
  shifted,
  onEarlier,
  onLater,
  onReset,
}: Props) {
  return (
    <div className="mt-3 rounded-2xl bg-soft/70 px-3 py-3">
      <div className="grid grid-cols-2 gap-2">
        <HoldButton label="Lyrics earlier" onNudge={onEarlier} />
        <HoldButton label="Lyrics later" onNudge={onLater} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink" aria-live="polite">
          {shiftLabel}
        </p>
        <button
          type="button"
          className="teacher-btn-secondary min-h-11 px-4 text-sm"
          onClick={onReset}
          disabled={!shifted}
        >
          Reset
        </button>
      </div>
      <p className="mt-1 text-sm text-ink/70" aria-live="polite" lang="vi">
        {currentLine ? `Now singing: ${currentLine}` : "No lyric at this moment"}
      </p>
    </div>
  );
}

function HoldButton({ label, onNudge }: { label: string; onNudge: () => void }) {
  const nudgeRef = useRef(onNudge);
  const delayRef = useRef<number | null>(null);
  const repeatRef = useRef<number | null>(null);
  nudgeRef.current = onNudge;

  function stop() {
    if (delayRef.current != null) window.clearTimeout(delayRef.current);
    if (repeatRef.current != null) window.clearInterval(repeatRef.current);
    delayRef.current = null;
    repeatRef.current = null;
  }

  useEffect(() => stop, []);

  return (
    <button
      type="button"
      className="teacher-btn-secondary min-h-12 px-2 text-sm"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        nudgeRef.current();
        stop();
        delayRef.current = window.setTimeout(() => {
          repeatRef.current = window.setInterval(() => nudgeRef.current(), 140);
        }, 380);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        nudgeRef.current();
      }}
    >
      {label}
    </button>
  );
}
