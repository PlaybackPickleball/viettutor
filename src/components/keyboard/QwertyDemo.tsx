"use client";

import { useEffect, useMemo, useState } from "react";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"] as const;

type Props = {
  telex: string;
  result: string;
};

export function QwertyDemo({ telex, result }: Props) {
  const keys = useMemo(
    () =>
      telex
        .split("")
        .map((ch) => (ch === " " ? "space" : ch.toLowerCase())),
    [telex],
  );
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [telex]);

  useEffect(() => {
    if (!playing || reduced) return;
    if (index >= keys.length) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setIndex((n) => n + 1), 650);
    return () => window.clearTimeout(id);
  }, [playing, index, keys.length, reduced]);

  const active = index > 0 && index <= keys.length ? keys[index - 1] : null;
  const shown = reduced || !playing ? keys.length : index;

  function replay() {
    if (reduced) {
      setIndex(keys.length);
      setPlaying(false);
      return;
    }
    setIndex(0);
    setPlaying(true);
  }

  return (
    <div className="rounded-2xl bg-soft px-3 py-3">
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm text-ink/75">
          Type <span className="font-medium text-ink">{telex}</span>
        </p>
        <p className="font-hand text-3xl text-ink" lang="vi">
          {result}
        </p>
      </div>
      <div className="mt-3 space-y-1.5" aria-hidden>
        {ROWS.map((row) => (
          <div key={row} className="flex justify-center gap-0.5">
            {row.split("").map((key) => (
              <span
                key={key}
                className={`flex h-10 min-w-0 flex-1 items-center justify-center rounded-md text-sm ${
                  active === key ? "bg-coral-deep text-paper" : "bg-paper text-ink ring-1 ring-[#e8d9c8]"
                }`}
              >
                {key}
              </span>
            ))}
          </div>
        ))}
        <div className="flex justify-center">
          <span
            className={`flex h-9 w-40 items-center justify-center rounded-md text-xs ${
              active === "space" ? "bg-coral-deep text-paper" : "bg-paper text-ink ring-1 ring-[#e8d9c8]"
            }`}
          >
            space
          </span>
        </div>
      </div>
      <p className="mt-3 text-sm text-ink/75" aria-live="polite">
        {keys.slice(0, shown).map((key, i) => (
          <span key={`${key}-${i}`} className="mr-1 font-medium text-ink">
            {key === "space" ? "␣" : key}
          </span>
        ))}
        {shown >= keys.length ? (
          <span lang="vi"> → {result}</span>
        ) : null}
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="button" className="teacher-btn-secondary min-h-12 w-full sm:flex-1" onClick={replay}>
          Replay
        </button>
        {reduced ? (
          <button
            type="button"
            className="teacher-btn-secondary min-h-12 w-full sm:flex-1"
            onClick={() => setIndex((n) => Math.min(keys.length, n + 1))}
          >
            Next key
          </button>
        ) : (
          <button
            type="button"
            className="teacher-btn-primary min-h-12 w-full whitespace-nowrap sm:flex-1"
            onClick={() => {
              setIndex(0);
              setPlaying(true);
            }}
          >
            Show me how
          </button>
        )}
      </div>
    </div>
  );
}
