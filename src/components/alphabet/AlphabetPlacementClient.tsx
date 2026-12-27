"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AudioStatusBadge } from "@/components/alphabet/AudioStatusBadge";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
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

  const startGroup = useMemo(() => (result ? getAlphabetGroup(result.startGroupId) : null), [result]);

  function advance(nextAnswers: Record<string, string>) {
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
  }

  function submitChoice(id: string) {
    if (!q || selected) return;
    setSelected(id);
    const nextAnswers = { ...answers, [q.id]: id };
    setAnswers(nextAnswers);
    window.setTimeout(() => advance(nextAnswers), 280);
  }

  /** Audio failed, so the question stays unanswered and never counts as known. */
  function skipQuestion() {
    if (selected) return;
    advance(answers);
  }

  if (result && startGroup) {
    return (
      <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
        <LessonHeader backHref="/alphabet" backLabel="Alphabet" title="Here’s a good place to start" />
        <p className="text-ink/80">{result.noteEn}</p>
        <p className="mt-4 font-display text-xl text-ink">
          Start at group {startGroup.order} · {startGroup.titleEn}
        </p>
        {result.familiarGroupIds.length > 0 ? (
          <p className="mt-2 text-sm text-ink/75">
            You already know:{" "}
            {result.familiarGroupIds.map((id) => getAlphabetGroup(id)?.titleEn ?? id).join(", ")}. You can
            review these any time.
          </p>
        ) : (
          <p className="mt-2 text-sm text-ink/75">We’ll begin with the first group.</p>
        )}
        <LessonAction>
          <Link href={`/alphabet/g/${startGroup.id}`} className="teacher-btn-primary w-full text-center">
            Start: {startGroup.titleEn}
          </Link>
        </LessonAction>
      </div>
    );
  }

  if (!q) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader backHref="/alphabet" backLabel="Alphabet" title="Check what you know" />
        <p className="text-ink/80">There are no questions right now.</p>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <LessonHeader
        backHref="/alphabet"
        backLabel="Alphabet"
        title="Check what you know"
        step={index + 1}
        total={total}
        unit="Question"
      />
      {index === 0 ? <p className="mb-4 text-ink/80">Reading and listening only. No speaking.</p> : null}

      <section className="ami-card px-4 py-5">
        <p className="mt-2 text-ink/80">{q.promptEn}</p>
        {q.audio ? (
          <div className="mt-4">
            <ListenControls text={q.audio} nativePath={q.nativePath} onContinueWithoutAudio={skipQuestion} />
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
