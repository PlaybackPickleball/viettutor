"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AudioStatusBadge } from "@/components/alphabet/AudioStatusBadge";
import { BrandMark } from "@/components/BrandMark";
import { ListenControls } from "@/components/ListenControls";
import { PLACEMENT_QUESTIONS, scorePlacement } from "@/lib/alphabetFoundations/placement";
import { getAlphabetGroup } from "@/lib/alphabetFoundations/groups";
import { savePlacementResult } from "@/lib/alphabetFoundations/progress";
import { browserStore } from "@/lib/experience/store";
import { touchAlphabetActivity } from "@/lib/experience/resume";

export function AlphabetPlacementClient() {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<ReturnType<typeof scorePlacement> | null>(null);

  const q = PLACEMENT_QUESTIONS[index];
  const total = PLACEMENT_QUESTIONS.length;

  const startGroup = useMemo(
    () => (result ? getAlphabetGroup(result.startGroupId) : null),
    [result],
  );

  function submitChoice(id: string) {
    if (!q || selected) return;
    setSelected(id);
    const nextAnswers = { ...answers, [q.id]: id };
    setAnswers(nextAnswers);
    window.setTimeout(() => {
      if (index + 1 >= total) {
        const scored = scorePlacement(nextAnswers);
        const store = browserStore();
        savePlacementResult(store, scored);
        touchAlphabetActivity(store, scored.startGroupId, 0);
        setResult(scored);
      } else {
        setIndex((i) => i + 1);
        setSelected(null);
      }
    }, 280);
  }

  if (result && startGroup) {
    return (
      <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
        <BrandMark href="/alphabet" />
        <p className="quiet-label mt-4">Check complete</p>
        <h1 className="mt-1 font-display text-3xl text-ink">Here’s a sensible start</h1>
        <p className="mt-3 text-ink/65">{result.noteEn}</p>
        <p className="mt-4 font-display text-xl text-ink">
          Start at group {startGroup.order} · {startGroup.titleEn}
        </p>
        {result.familiarGroupIds.length > 0 ? (
          <p className="mt-2 text-sm text-ink/55">
            Familiar for written/listening (review anytime):{" "}
            {result.familiarGroupIds.join(", ")}
          </p>
        ) : (
          <p className="mt-2 text-sm text-ink/55">We’ll begin at group 1 — no rush.</p>
        )}
        <Link
          href={`/alphabet/g/${startGroup.id}`}
          className="teacher-btn-primary mt-8 w-full text-center"
        >
          Start · {startGroup.titleEn}
        </Link>
        <Link href="/alphabet" className="teacher-btn-secondary mt-3 w-full text-center">
          Alphabet hub
        </Link>
      </div>
    );
  }

  if (!q) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-10 text-ink/50">No questions.</p>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <BrandMark href="/alphabet" />
          <p className="quiet-label mt-3">Check what you know</p>
          <h1 className="mt-1 font-display text-2xl text-ink">Written + listening</h1>
          <p className="mt-1 text-sm text-ink/55">
            No mic · ~2 min · does not measure speaking
          </p>
        </div>
        <Link
          href="/alphabet"
          className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-ink/70 ring-1 ring-[#e8d9c8]"
        >
          Exit
        </Link>
      </header>

      <div className="mb-4 h-2 overflow-hidden rounded-full bg-ink/10" aria-label="Check progress">
        <div
          className="h-full rounded-full bg-coral transition-all motion-reduce:transition-none"
          style={{ width: `${Math.round(((index + 1) / total) * 100)}%` }}
        />
      </div>

      <section className="ami-card px-4 py-5">
        <p className="text-xs text-ink/45">
          Question {index + 1} of {total}
        </p>
        <p className="mt-2 text-ink/80">{q.promptEn}</p>
        {q.audio ? (
          <div className="mt-4">
            <ListenControls text={q.audio} nativePath={q.nativePath} />
            {q.audioStatus ? <AudioStatusBadge status={q.audioStatus} /> : null}
          </div>
        ) : null}
        <ul className="mt-5 space-y-2">
          {q.choices.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={`w-full rounded-2xl px-4 py-3 text-left text-sm ring-1 ${
                  selected === c.id ? "bg-coral/15 ring-coral/40" : "bg-soft ring-transparent"
                }`}
                onClick={() => submitChoice(c.id)}
              >
                {c.label}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
