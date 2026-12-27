"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  /** Empty for ngang — shows “no mark” guidance. */
  strokePath: string;
  guideEn: string;
  markLabel: string;
};

/**
 * Animated stroke demo + finger/mouse trace for tone marks.
 * The screen around it owns the next button. Tracing is never scored.
 */
export function ToneMarkTrace({ strokePath, guideEn, markLabel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [clears, setClears] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
  }, [strokePath, clears]);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!strokePath) return;
    drawing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.strokeStyle = "#b04d2a";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function onUp() {
    drawing.current = false;
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink/75">{guideEn}</p>
      {!strokePath ? (
        <div className="ami-card px-4 py-6 text-center">
          <p className="font-display text-2xl text-ink">No mark</p>
          <p className="mt-1 text-sm text-ink/75">
            Ngang has no written mark. The other five tones each have one.
          </p>
        </div>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-2xl border border-[#e8d9c8] bg-paper">
            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
              aria-hidden
            >
              <path
                d={strokePath}
                fill="none"
                stroke="var(--coral)"
                strokeWidth="3"
                strokeLinecap="round"
                className="tone-pitch-draw"
              />
            </svg>
            <canvas
              ref={canvasRef}
              className="relative z-[1] h-44 w-full touch-none"
              aria-label={`Trace ${markLabel}`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            />
          </div>
          <button type="button" className="text-link" onClick={() => setClears((n) => n + 1)}>
            Clear and trace again
          </button>
        </>
      )}
    </div>
  );
}
