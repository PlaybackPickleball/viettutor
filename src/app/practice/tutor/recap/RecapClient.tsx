"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { LocalMicRecorder } from "@/components/LocalMicRecorder";
import { FixPractice } from "@/components/liveTutor/FixPractice";
import { LineReplay } from "@/components/liveTutor/LineReplay";
import { Icon } from "@/components/ui/Icon";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import {
  deleteTranscript,
  heldRecap,
  holdRecap,
  holdSetup,
  saveTranscript,
  saveTutorWord,
} from "@/lib/liveTutor/browserStore";
import { scenarioById } from "@/lib/liveTutor/catalog";
import { courseEntry } from "@/lib/liveTutor/lessons";
import { loadMemory, saveCorrection } from "@/lib/liveTutor/memory";
import { lessonHref } from "@/lib/liveTutor/offers";
import { clock } from "@/lib/liveTutor/protocol";
import type { Recap, VocabSource } from "@/lib/liveTutor/recap";
import { forgetTabPage } from "@/lib/nav/memory";
import { findVocabByExpression } from "@/lib/vocab/store";

const SOURCE: Record<VocabSource, { label: string; pill: string }> = {
  reviewed: { label: "Teacher-reviewed", pill: "pill-green" },
  course: { label: "From the course", pill: "pill" },
  ai: { label: "AI suggestion", pill: "pill-coral" },
};

const ENDED: Record<Recap["endedBy"], string> = {
  learner: "You ended the conversation.",
  time: "This conversation reached its time limit.",
  dropped: "The connection dropped, so the conversation stopped early.",
};

const SMALL = "teacher-btn-secondary !min-h-11 !gap-1.5 !px-2.5 !py-1.5 !text-sm";

export function RecapClient() {
  const router = useRouter();
  const [recap, setRecap] = useState<Recap | null | undefined>(undefined);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [repeating, setRepeating] = useState<string | null>(null);
  const [audioFailed, setAudioFailed] = useState<string | null>(null);
  const [transcriptId, setTranscriptId] = useState<string | null>(null);
  const [remembered, setRemembered] = useState<Set<string>>(new Set());
  const run = useRef(0);

  useEffect(() => {
    const r = heldRecap();
    setRecap(r);
    if (r) {
      setSaved(new Set(r.words.filter((w) => findVocabByExpression(w.vi)).map((w) => w.vi)));
      setRemembered(new Set(loadMemory().map((item) => item.better)));
    }
    window.setTimeout(() => forgetTabPage("/practice/tutor/recap"), 0);
    return () => {
      run.current += 1;
      stopSpeaking();
    };
  }, []);

  if (recap === undefined) return <div className="studio-shell" />;
  if (recap === null) {
    return (
      <div className="studio-shell">
        <LessonHeader backHref="/practice/tutor" backLabel="AI Live Tutor" title="Conversation recap" />
        <div className="ami-card px-4 py-4 text-sm text-ink">
          This recap is no longer here. Conversations are only kept when you choose to save the transcript.
        </div>
        <LessonAction>
          <Link href="/practice/tutor" className="teacher-btn-primary w-full">
            Back to AI Live Tutor
          </Link>
        </LessonAction>
      </div>
    );
  }

  const scenario = scenarioById(recap.setup.scenario)!;
  const spoke = recap.transcript.some((l) => l.who === "learner");

  const hear = (text: string, nativePath?: string | null, slow = false) => {
    const id = ++run.current;
    setAudioFailed(null);
    stopSpeaking();
    speakVietnamese(text, {
      slow,
      nativePath: nativePath ?? undefined,
      preferNative: Boolean(nativePath),
      deviceVoice: true,
    }).catch(() => {
      if (id === run.current) setAudioFailed(text);
    });
  };

  const tools = (text: string, nativePath: string | null, extra?: ReactNode) => (
    <div className="mt-2">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={SMALL} aria-label={`Hear ${text}`} onClick={() => hear(text, nativePath)}>
          <Icon name="sound" size={16} />
          Hear
        </button>
        <button
          type="button"
          className={SMALL}
          aria-label={`Repeat ${text}`}
          aria-expanded={repeating === text}
          onClick={() => {
            if (repeating === text) {
              setRepeating(null);
              stopSpeaking();
              return;
            }
            setRepeating(text);
            hear(text, nativePath, true);
          }}
        >
          <Icon name="repeat" size={16} />
          Repeat
        </button>
        {extra}
      </div>
      {audioFailed === text ? (
        <p className="mt-2 text-sm text-coral-ink" role="alert">
          Audio isn’t available for this phrase on this device.
        </p>
      ) : null}
      {repeating === text ? (
        <div className="mt-2 rounded-xl bg-soft px-3 py-3">
          <p className="text-sm text-ink">
            Say it after the tutor:{" "}
            <span className="font-semibold" lang="vi">
              {text}
            </span>
          </p>
          <LocalMicRecorder quiet label="Optional: record yourself to compare" />
        </div>
      ) : null}
    </div>
  );

  const again = () => {
    holdSetup(recap.setup);
    holdRecap(null);
    router.push("/practice/tutor/live");
  };

  return (
    <div className="studio-shell">
      <LessonHeader backHref="/practice" backLabel="Practice" title="Conversation recap" titleVi={scenario.titleVi} />
      <div className="space-y-5">
        <section className="ami-card px-4 py-4" aria-label="Summary">
          <p className="font-display text-xl text-ink">{clock(spoke ? recap.seconds : 0)} practiced</p>
          <p className="mt-0.5 text-sm text-ink/75">
            {scenario.title}. {ENDED[recap.endedBy]}
            {spoke ? "" : " We didn’t catch a reply from you, so no practice time is shown."}
          </p>
          <div className="mt-3 border-t border-[#eee8df] pt-3">
            {recap.goalEvidence ? (
              <>
                <span className="pill-green">
                  <Icon name="check" size={14} />
                  Goal reached
                </span>
                <p className="mt-2 text-sm text-ink">{recap.goal}</p>
                <p className="mt-1 text-sm text-ink/80">
                  You said:{" "}
                  <span lang="vi" className="font-semibold">
                    {recap.goalEvidence}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-sm text-ink/80">
                <span className="font-semibold text-ink">Goal:</span> {recap.goal}
              </p>
            )}
          </div>
        </section>

        <section aria-labelledby="recap-fixes">
          <h2 className="font-display text-base text-ink" id="recap-fixes">
            Ways to say it
          </h2>
          <p className="mt-0.5 text-xs text-ink/75">AI suggestions from your conversation. A teacher hasn’t reviewed these.</p>
          {recap.corrections.length ? (
            <ul className="mt-2 space-y-2.5">
              {recap.corrections.map((c) => (
                <li key={c.said} className="ami-card px-4 py-3">
                  <p className="quiet-label">You said</p>
                  <p className="text-sm text-ink/80" lang="vi">
                    {c.said}
                  </p>
                  <p className="quiet-label mt-2">Try saying</p>
                  <p className="font-display text-lg text-ink" lang="vi">
                    {c.better}
                  </p>
                  <p className="mt-1 text-sm text-ink/80">{c.why}</p>
                  {tools(c.better, courseEntry(c.better)?.nativePath ?? null)}
                  <FixPractice
                    correction={c}
                    saved={remembered.has(c.better)}
                    onSave={() => {
                      saveCorrection(c, recap.setup.scenario, recap.setup.lessonId);
                      saveTutorWord(
                        {
                          vi: c.better,
                          en: c.why,
                          source: "ai",
                          nativePath: courseEntry(c.better)?.nativePath ?? null,
                          example: c.said,
                        },
                        recap.setup,
                      );
                      setRemembered((s) => new Set(s).add(c.better));
                      setSaved((s) => new Set(s).add(c.better));
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="ami-card mt-2 px-4 py-3 text-sm text-ink/80">No corrections to show from this conversation.</p>
          )}
        </section>

        <section aria-labelledby="recap-words">
          <h2 className="font-display text-base text-ink" id="recap-words">
            Useful words
          </h2>
          <p className="mt-0.5 text-xs text-ink/75">Saved words come back in Review. Check AI suggestions as you learn.</p>
          <ul className="mt-2 space-y-2.5">
            {recap.words.map((w) => {
              const isSaved = saved.has(w.vi);
              return (
                <li key={w.vi} className="ami-card px-4 py-3" data-recap-word={w.vi}>
                  <span className={SOURCE[w.source].pill}>{SOURCE[w.source].label}</span>
                  <p className="mt-2 font-display text-lg text-ink" lang="vi">
                    {w.vi}
                  </p>
                  <p className="text-sm text-ink/80">{w.en}</p>
                  {tools(
                    w.vi,
                    w.nativePath,
                    <button
                      type="button"
                      className={SMALL}
                      aria-disabled={isSaved}
                      aria-label={isSaved ? `${w.vi} is saved to My Words` : `Save ${w.vi} to My Words`}
                      onClick={() => {
                        if (isSaved) return;
                        saveTutorWord(w, recap.setup);
                        setSaved((s) => new Set(s).add(w.vi));
                      }}
                    >
                      <Icon name={isSaved ? "check" : "star"} size={16} />
                      {isSaved ? "Saved" : "Save to My Words"}
                    </button>,
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {recap.transcript.length ? (
          <section className="ami-card px-4 py-3" aria-labelledby="recap-transcript">
            <h2 className="text-sm font-semibold text-ink" id="recap-transcript">
              Transcript
            </h2>
            <p className="mt-0.5 text-xs text-ink/75">
              {transcriptId
                ? "Saved on this device. You can delete it here or on the AI Live Tutor screen."
                : "This transcript disappears when you leave unless you save it on this device."}
            </p>
            <button
              type="button"
              className={`${SMALL} mt-2`}
              onClick={() => {
                if (transcriptId) {
                  deleteTranscript(transcriptId);
                  setTranscriptId(null);
                } else {
                  setTranscriptId(saveTranscript(scenario.title, recap.transcript).id);
                }
              }}
            >
              {transcriptId ? "Delete transcript" : "Save transcript"}
            </button>
            <ol className="mt-3 space-y-2">
              {recap.transcript.map((line, i) => (
                <li key={`${line.who}-${i}`}>
                  <p className="text-[0.7rem] font-semibold text-ink/75">{line.who === "tutor" ? "Tutor" : "You"}</p>
                  <p className="text-sm text-ink" lang="vi">
                    {line.text}
                  </p>
                  <LineReplay id={line.id} text={line.text} />
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {recap.setup.lessonId ? (
          <Link href={lessonHref(recap.setup.lessonId)} className="text-link">
            Back to this lesson
          </Link>
        ) : null}
      </div>

      <LessonAction>
        <button type="button" className="teacher-btn-primary w-full" onClick={again}>
          Practice again
        </button>
        <Link href="/learn" className="text-link" onClick={() => holdRecap(null)}>
          Back to my learning journey
        </Link>
      </LessonAction>
    </div>
  );
}
