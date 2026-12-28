"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { LocationStamp } from "@/components/learn/LocationStamp";
import type { Chapter } from "@/lib/learn/adventureMap";
import { collectStamps } from "@/lib/learn/adventureStamps";

const PETALS = [
  { left: "8%", drift: "1.5rem", delay: "0.2s" },
  { left: "26%", drift: "-1rem", delay: "0.65s" },
  { left: "48%", drift: "1.25rem", delay: "0.4s" },
  { left: "68%", drift: "-1.5rem", delay: "0.8s" },
  { left: "88%", drift: "-0.75rem", delay: "0.3s" },
];

/**
 * Celebrates a chapter the moment its last lesson is finished, and shows nothing otherwise.
 * Each stamp is announced once, by whichever screen notices it first.
 */
export function StampEarned({ floating = false }: { floating?: boolean }) {
  const [earned, setEarned] = useState<Chapter[]>([]);

  useEffect(() => {
    const fresh = collectStamps();
    if (fresh.length > 0) setEarned(fresh);
  }, []);

  if (earned.length === 0) return null;
  const card = (
    <section
      role="status"
      data-stamp-earned=""
      className="relative overflow-hidden rounded-[1.75rem] border-2 border-ink bg-paper px-5 py-5 text-center shadow-soft"
    >
      <span className="pointer-events-none absolute inset-0 motion-reduce:hidden" aria-hidden>
        {PETALS.map((p) => (
          <span
            key={p.left}
            className="absolute top-2 h-3 w-2 animate-petal rounded-[100%_0] bg-[#e9a0a0]"
            style={{ left: p.left, animationDelay: p.delay, "--drift": p.drift } as CSSProperties}
          />
        ))}
      </span>
      <div className="flex flex-wrap justify-center gap-3">
        {earned.map((c) => (
          <LocationStamp
            key={c.id}
            chapter={c}
            earned
            className={`-rotate-6 animate-stampPress motion-reduce:animate-none ${earned.length > 2 ? "w-20" : "w-28"}`}
          />
        ))}
      </div>
      <p className="mt-3 font-display text-xl font-bold text-ink">
        {earned.length === 1 ? `${earned[0]!.placeEn} stamp collected` : `${earned.length} stamps collected`}
      </p>
      <p className="mt-1 text-sm text-ink/80">
        {earned.length === 1
          ? `You finished all ${earned[0]!.total} lessons here. The stamp is in your passport.`
          : `You finished every lesson in these chapters: ${earned.map((c) => c.placeEn).join(", ")}.`}
      </p>
      {floating ? (
        <button type="button" className="teacher-btn-secondary mt-3 w-full" onClick={() => setEarned([])}>
          Close
        </button>
      ) : null}
    </section>
  );
  if (!floating) return <div className="mt-5">{card}</div>;
  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--tab-bar)+env(safe-area-inset-bottom)+0.75rem)] z-30 mx-auto w-full max-w-lg px-5">
      {card}
    </div>
  );
}
