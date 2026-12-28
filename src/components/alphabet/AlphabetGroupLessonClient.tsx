"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AudioStatusBadge } from "@/components/alphabet/AudioStatusBadge";
import { LetterTeachCard } from "@/components/alphabet/LetterTeachCard";
import { getChartLetter } from "@/lib/alphabetFoundations/chart";
import { BrandMark } from "@/components/BrandMark";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonResult } from "@/components/lesson/LessonResult";
import { withReplay } from "@/components/lesson/withReplay";
import { LessonHeader, minutesLeft } from "@/components/lesson/LessonHeader";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import type { AlphabetGroup, AlphabetStep } from "@/lib/alphabetFoundations/groups";
import { nextAlphabetGroup } from "@/lib/alphabetFoundations/groups";
import {
  completeAlphabetGroup,
  loadAlphabetFoundations,
  recordAlphabetMiss,
  recordAlphabetSpeak,
  touchAlphabetGroup,
} from "@/lib/alphabetFoundations/progress";
import { browserStore } from "@/lib/experience/store";
import { touchAlphabetActivity } from "@/lib/experience/resume";
import { finishLessonScore, markFirstAnswer, startLessonScore, type LessonScore } from "@/lib/learn/stars";
import { stopSpeaking } from "@/lib/audio";
import { forgetTabPage } from "@/lib/nav/memory";
import { playAnswerCue } from "@/lib/sfx";

type Props = { group: AlphabetGroup; onReplay: () => void };

function AlphabetGroupLesson({ group, onReplay }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [heard, setHeard] = useState(false);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [buildPicks, setBuildPicks] = useState<string[]>([]);
  const [spoke, setSpoke] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const listenRef = useRef<ListenControlsHandle | null>(null);
  const [score, setScore] = useState<LessonScore | null>(null);
  const [missedFlash, setMissedFlash] = useState<string[]>([]);

  const step: AlphabetStep | undefined = group.steps[stepIndex];
  const total = group.steps.length;
  const next = nextAlphabetGroup(group.id);

  useEffect(() => {
    const store = browserStore();
    const state = loadAlphabetFoundations(store);
    const prog = state.groups[group.id];
    const start =
      prog && !prog.completed && prog.stepIndex > 0 && prog.stepIndex < group.steps.length
        ? prog.stepIndex
        : 0;
    setStepIndex(start);
    startLessonScore(group.id, start > 0);
    setMissedFlash(prog?.missedIds ?? []);
    touchAlphabetActivity(store, group.id, start);
    touchAlphabetGroup(store, group.id, start);
    setReady(true);
  }, [group.id, group.steps.length]);

  useEffect(() => {
    setHeard(false);
    setSolved(false);
    setFeedback(null);
    setSelectedId(null);
    setBuildPicks([]);
    setSpoke(false);
    setShowHint(false);
    stopSpeaking();
  }, [stepIndex, group.id]);

  const recallChoices = useMemo(() => {
    if (!step || step.kind !== "recall") return [];
    if (!step.reshuffleMisses || missedFlash.length === 0) return step.choices;
    const pool = step.missPool ?? [];
    const missHit = missedFlash.find((m) => pool.includes(m));
    if (!missHit) return step.choices;
    // Prefer a choice whose label/id relates to a missed letter.
    const boosted = [...step.choices].sort((a, b) => {
      const aHit = a.label.includes(missHit) || a.id.includes(missHit) ? 0 : 1;
      const bHit = b.label.includes(missHit) || b.id.includes(missHit) ? 0 : 1;
      return aHit - bHit;
    });
    return boosted;
  }, [step, missedFlash]);

  function persistStep(nextIndex: number) {
    const store = browserStore();
    touchAlphabetGroup(store, group.id, nextIndex);
    touchAlphabetActivity(store, group.id, nextIndex);
  }

  function advance() {
    stopSpeaking();
    if (stepIndex + 1 >= total) {
      const store = browserStore();
      completeAlphabetGroup(store, group.id);
      touchAlphabetActivity(store, group.id, total);
      forgetTabPage(`/alphabet/g/${group.id}`);
      setScore(finishLessonScore(group.id));
      return;
    }
    const nextIndex = stepIndex + 1;
    setStepIndex(nextIndex);
    persistStep(nextIndex);
  }

  function onChoice(optionId: string, correctId: string, missId?: string) {
    if (solved) return;
    setSelectedId(optionId);
    const ok = optionId === correctId;
    markFirstAnswer(group.id, step!.id, ok);
    playAnswerCue(ok ? "correct" : "retry");
    if (ok) {
      setFeedback("Nice, that’s it.");
      setSolved(true);
    } else {
      setFeedback("Not quite. Try again.");
      if (missId) {
        const store = browserStore();
        recordAlphabetMiss(store, group.id, missId);
        setMissedFlash((prev) => (prev.includes(missId) ? prev : [...prev, missId]));
      }
    }
  }

  function toggleBuildTile(tile: string, target: string) {
    if (solved) return;
    const nextPicks = [...buildPicks, tile];
    const formed = nextPicks.join("");
    if (formed === target) {
      markFirstAnswer(group.id, step!.id, true);
      setBuildPicks(nextPicks);
      setFeedback("Nice, you built it.");
      setSolved(true);
      playAnswerCue("correct");
      return;
    }
    if (formed.length >= target.length) {
      markFirstAnswer(group.id, step!.id, false);
      setBuildPicks([]);
      setFeedback("Not quite. Start again.");
      playAnswerCue("retry");
      return;
    }
    // Intermediate tile taps — no cue until the build is checked.
    setBuildPicks(nextPicks);
  }

  if (!ready || !step) {
    return (
      <div className="studio-shell" role="status">
        <div className="top-bar">
          <BrandMark />
        </div>
        <p className="mt-10 text-ink/75">Loading group…</p>
      </div>
    );
  }

  if (score) {
    return (
      <div className="studio-shell animate-riseIn">
        <LessonHeader backHref="/alphabet" backLabel="Alphabet" title="Lesson complete" art={false} />
        <LessonResult lessonId={group.id} {...score}>
          <p className="text-center text-ink/80">
            You finished <span lang="vi">{group.titleEn}</span>.
          </p>
          {missedFlash.length > 0 ? (
            <p className="text-center text-sm text-ink/80">
              Worth another look: <span lang="vi">{missedFlash.join(", ")}</span>
            </p>
          ) : null}
        </LessonResult>
        <LessonAction>
          <Link
            href={next ? `/alphabet/g/${next.id}` : "/dau-thanh"}
            className="teacher-btn-primary w-full text-center"
          >
            {next ? `Next group: ${next.titleEn}` : "Next: Tones"}
          </Link>
          <div className="flex justify-center gap-6">
            <button type="button" className="text-link" onClick={onReplay}>
              Play again
            </button>
            <Link href={`/alphabet/practice/${group.id}`} className="text-link">
              Practice letter names
            </Link>
          </div>
        </LessonAction>
      </div>
    );
  }

  const isQuestion = step.kind === "choose" || step.kind === "recall";
  const hint = isQuestion
    ? [("vowelHintEn" in step && step.vowelHintEn) || null, step.hintEn].filter(Boolean).join(" ")
    : null;

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref="/alphabet"
        backLabel="Alphabet"
        title={group.titleEn}
        step={stepIndex + 1}
        total={total}
        minutesLeft={minutesLeft(group.durationMin, stepIndex, total)}
      />

      <section key={step.id} className="ami-card px-4 py-4" aria-live="polite">
        <h2 className="font-display text-lg text-ink">{step.promptEn}</h2>

        {step.kind === "hear" ? (
          <>
            {getChartLetter(step.target) ? (
              <LetterTeachCard grapheme={step.target} plain />
            ) : (
              <p className="mt-3 text-center font-display text-6xl text-ink" lang="vi">
                {step.target}
              </p>
            )}
            <ListenControls
              ref={listenRef}
              className="mt-3"
              text={step.target}
              nativePath={step.nativePath}
              onListened={() => setHeard(true)}
              onContinueWithoutAudio={advance}
            />
          </>
        ) : null}

        {isQuestion ? (
          <>
            {step.kind === "choose" && step.audio ? (
              <ListenControls
                className="mt-3"
                text={step.audio}
                nativePath={step.nativePath}
                onContinueWithoutAudio={advance}
              />
            ) : null}
            <ul className="mt-4 space-y-2">
              {(step.kind === "recall" ? recallChoices : step.choices).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="answer w-full text-left"
                    data-answer={selectedId !== c.id ? undefined : solved ? "correct" : "wrong"}
                    onClick={() =>
                      onChoice(c.id, step.correctId, c.id !== step.correctId ? c.label : undefined)
                    }
                  >
                    <span className="text-lg font-medium text-ink" lang="vi">
                      {c.label}
                    </span>
                    {solved && c.glossEn ? (
                      <span className="ml-2 text-sm text-ink/75">{c.glossEn}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
            {!solved ? (
              showHint ? (
                <p className="mt-3 rounded-2xl bg-soft px-4 py-3 text-sm text-ink/80">Hint: {hint}</p>
              ) : (
                <button type="button" className="text-link mt-1" onClick={() => setShowHint(true)}>
                  Need a hint?
                </button>
              )
            ) : null}
          </>
        ) : null}

        {step.kind === "say" ? (
          <>
            <p className="mt-3 text-center font-display text-5xl text-ink" lang="vi">
              {step.target}
            </p>
            {step.glossEn ? <p className="mt-1 text-center text-sm text-ink/75">{step.glossEn}</p> : null}
            <ListenControls className="my-4 justify-center" text={step.target} nativePath={step.nativePath} />
            <SpeakCompareAssess
              itemId={`alphabet-${group.id}-${step.id}`}
              expectedText={step.target}
              onPracticed={() => {
                setSpoke(true);
                recordAlphabetSpeak(browserStore(), group.id, step.id, false);
              }}
            />
          </>
        ) : null}

        {step.kind === "build" ? (
          <>
            <p className="mt-3 text-center font-display text-4xl text-ink" lang="vi">
              {buildPicks.join("") || "·"}
            </p>
            <p className="mt-1 text-center text-sm text-ink/75">{step.glossEn}</p>
            <ListenControls className="mt-3 justify-center" text={step.target} nativePath={step.nativePath} />
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {step.tiles.map((tile, i) => (
                <button
                  key={`${tile}-${i}`}
                  type="button"
                  className="answer min-w-[3rem] font-display text-2xl"
                  lang="vi"
                  onClick={() => toggleBuildTile(tile, step.target)}
                >
                  {tile}
                </button>
              ))}
            </div>
            {buildPicks.length > 0 && !solved ? (
              <button type="button" className="text-link mt-1 w-full" onClick={() => setBuildPicks([])}>
                Clear
              </button>
            ) : null}
            {solved && step.tonePreview ? (
              <div className="mt-4 rounded-2xl bg-soft px-3 py-3">
                <p className="font-display text-xl text-ink" lang="vi">
                  {step.tonePreview.base} → {step.tonePreview.toned}
                </p>
                <p className="my-2 text-sm text-ink/80">{step.tonePreview.tipEn}</p>
                <ListenControls text={step.tonePreview.toned} nativePath={step.tonePreview.nativePath} />
              </div>
            ) : null}
          </>
        ) : null}

        {step.kind === "scene" ? <p className="mt-3 text-lg text-ink">{step.captionEn}</p> : null}

        {feedback ? (
          <p className="mt-3 text-sm font-medium text-ink" role="status">
            {feedback}
          </p>
        ) : null}
        {"audioStatus" in step && step.audioStatus ? <AudioStatusBadge status={step.audioStatus} /> : null}
      </section>

      <LessonAction>
        {step.kind === "hear" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => (heard ? advance() : void listenRef.current?.play(false))}
          >
            {heard ? "Continue" : "Listen first"}
          </button>
        ) : step.kind === "say" && !spoke ? (
          <button
            type="button"
            className="teacher-btn-secondary w-full"
            onClick={() => {
              recordAlphabetSpeak(browserStore(), group.id, step.id, true);
              advance();
            }}
          >
            Skip speaking
          </button>
        ) : isQuestion || step.kind === "build" ? (
          <button type="button" className="teacher-btn-primary w-full" disabled={!solved} onClick={advance}>
            Next
          </button>
        ) : (
          <button type="button" className="teacher-btn-primary w-full" onClick={advance}>
            Continue
          </button>
        )}
      </LessonAction>
    </div>
  );
}

export const AlphabetGroupLessonClient = withReplay(AlphabetGroupLesson);
