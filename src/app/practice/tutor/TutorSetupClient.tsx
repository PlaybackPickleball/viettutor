"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { readyAllowance, TutorAccess, useTutorStatus } from "@/components/liveTutor/TutorAccess";
import { TutorImage } from "@/components/liveTutor/TutorPortrait";
import { Icon } from "@/components/ui/Icon";
import {
  deleteTranscript,
  loadPrefs,
  loadTranscripts,
  savePrefs,
  type SavedTranscript,
  type TutorPrefs,
} from "@/lib/liveTutor/browserStore";
import { CORRECTIONS, LEVELS, TUTORS } from "@/lib/liveTutor/catalog";
import { tutorRequest } from "@/lib/liveTutor/client";
import { practiceLesson } from "@/lib/liveTutor/lessons";

export function TutorSetupClient() {
  const { status, refresh } = useTutorStatus();
  const [prefs, setPrefs] = useState<TutorPrefs | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedTranscript[]>([]);

  useEffect(() => {
    setPrefs(loadPrefs());
    setSaved(loadTranscripts());
    setLessonId(practiceLesson(new URLSearchParams(window.location.search).get("lesson"))?.id ?? null);
  }, []);

  const update = (patch: Partial<TutorPrefs>) => {
    if (!prefs) return;
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
  };

  const allowance = readyAllowance(status);
  const open = Boolean(status?.available);

  return (
    <div className="studio-shell">
      <LessonHeader backHref="/practice" backLabel="Practice" title="AI Live Tutor" titleVi="Gia sư tiếng Việt" />
      <div className="space-y-5">
        <TutorAccess status={status} refresh={refresh} />

        {open && prefs ? (
          <>
            <fieldset>
              <legend className="font-display text-base text-ink">Choose your tutor</legend>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {TUTORS.map((t) => {
                  const on = prefs.tutor === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={on}
                      className={`answer flex flex-col items-center gap-2 !p-3 ${on ? "!border-coral !bg-coral-soft" : ""}`}
                      onClick={() => update({ tutor: t.id })}
                    >
                      <TutorImage tutor={t.id} className="h-24 w-24 rounded-full" />
                      <span className="flex items-center gap-1 text-sm font-semibold">
                        {on ? <Icon name="check" size={16} className="text-coral-ink" /> : null}
                        {t.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <Choices legend="Your level" options={LEVELS} value={prefs.level} onChange={(level) => update({ level })} />
            <Choices
              legend="How much correction?"
              options={CORRECTIONS}
              value={prefs.correction}
              onChange={(correction) => update({ correction })}
            />

            <div className="text-sm text-ink/75">
              <p>The tutor is an AI voice. During a conversation your microphone audio goes to OpenAI.</p>
              <Link href="/settings/privacy" className="text-link -mb-2">
                About privacy
              </Link>
            </div>
          </>
        ) : null}

        {saved.length ? (
          <section aria-labelledby="saved-transcripts">
            <h2 className="font-display text-base text-ink" id="saved-transcripts">
              Saved transcripts
            </h2>
            <ul className="mt-2 space-y-2">
              {saved.map((t) => (
                <li key={t.id} className="ami-card px-4 py-2">
                  <details>
                    <summary className="flex cursor-pointer items-center text-sm font-semibold text-ink">
                      {t.title} · {new Date(t.savedAt).toLocaleDateString()}
                    </summary>
                    <ol className="my-2 space-y-1 text-sm" lang="vi">
                      {t.lines.map((l, i) => (
                        <li key={i}>
                          <span className="font-semibold">{l.who === "tutor" ? "Tutor" : "You"}:</span> {l.text}
                        </li>
                      ))}
                    </ol>
                    <button type="button" className="text-link" onClick={() => setSaved(deleteTranscript(t.id))}>
                      Delete transcript
                    </button>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {allowance ? (
          <button
            type="button"
            className="text-link !-mt-3 self-start"
            onClick={async () => {
              await tutorRequest("access", { method: "DELETE" });
              await refresh();
            }}
          >
            Remove my pilot code from this device
          </button>
        ) : null}
      </div>

      {allowance && !allowance.blocked ? (
        <LessonAction>
          <Link
            href={lessonId ? `/practice/tutor/scenarios?lesson=${lessonId}` : "/practice/tutor/scenarios"}
            className="teacher-btn-primary w-full"
            onClick={() => prefs && savePrefs(prefs)}
          >
            Choose a conversation
          </Link>
        </LessonAction>
      ) : status && !status.available ? (
        <LessonAction>
          <Link href="/practice" className="teacher-btn-primary w-full">
            Back to Practice
          </Link>
        </LessonAction>
      ) : null}
    </div>
  );
}

function Choices<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { id: T; label: string; hint: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="font-display text-base text-ink">{legend}</legend>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className="answer !px-1 text-center font-semibold leading-tight break-words text-[0.8rem]"
            aria-pressed={value === o.id}
            data-answer={value === o.id ? "picked" : undefined}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-ink/75">{options.find((o) => o.id === value)?.hint}</p>
    </fieldset>
  );
}
