"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AudioStatusBadge } from "@/components/alphabet/AudioStatusBadge";
import { LetterTeachCard } from "@/components/alphabet/LetterTeachCard";
import { getChartLetter } from "@/lib/alphabetFoundations/chart";
import { BrandMark } from "@/components/BrandMark";
import { ListenControls } from "@/components/ListenControls";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import {
  buildAlphabetCoachCue,
  SOUTHERN_TONE_NOTE,
} from "@/lib/alphabetFoundations/coachHonesty";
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
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import { alphabetNativePathForGrapheme } from "@/lib/alphabetAudio";
import { playAnswerCue } from "@/lib/sfx";

type Props = { group: AlphabetGroup };

export function AlphabetGroupLessonClient({ group }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [heard, setHeard] = useState(false);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [buildPicks, setBuildPicks] = useState<string[]>([]);
  const [spoke, setSpoke] = useState(false);
  const [skippedSpeak, setSkippedSpeak] = useState(false);
  const [done, setDone] = useState(false);
  const [coachCue, setCoachCue] = useState<string | null>(null);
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
    setSkippedSpeak(false);
    setCoachCue(null);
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
      setDone(true);
      return;
    }
    const nextIndex = stepIndex + 1;
    setStepIndex(nextIndex);
    persistStep(nextIndex);
  }

  /** Hear / Say: one tap advances — no separate Next (no double Next). */
  function finishHearAndAdvance() {
    if (!heard) return;
    advance();
  }

  function onChoice(optionId: string, correctId: string, missId?: string) {
    if (solved) return;
    setSelectedId(optionId);
    const ok = optionId === correctId;
    playAnswerCue(ok ? "correct" : "retry");
    if (ok) {
      setFeedback("Nice — that’s it.");
      setSolved(true);
    } else {
      setFeedback("Not quite — try again.");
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
      setBuildPicks(nextPicks);
      setFeedback("Built it.");
      setSolved(true);
      playAnswerCue("correct");
      return;
    }
    if (formed.length >= target.length) {
      setBuildPicks([]);
      setFeedback("Not quite — clear and try again.");
      playAnswerCue("retry");
      return;
    }
    // Intermediate tile taps — no cue until the build is checked.
    setBuildPicks(nextPicks);
  }

  if (!ready || !step) {
    return (
      <div className="studio-shell scene-wash" role="status">
        <BrandMark />
        <p className="mt-10 text-ink/75">Loading group…</p>
      </div>
    );
  }

  if (done) {
    const skippedAllSpeak =
      group.steps.filter((s) => s.kind === "say").length > 0 &&
      loadAlphabetFoundations(browserStore()).groups[group.id]?.spokenStepIds.length === 0;
    return (
      <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
        <BrandMark />
        <p className="quiet-label mt-4">Group complete</p>
        <h1 className="mt-1 font-display text-3xl text-ink">{group.titleEn}</h1>
        <p className="mt-2 text-ink/75">
          {skippedAllSpeak
            ? "Listening and building are saved. Speaking was skipped — no speaking claim."
            : "Solid finish — review anytime from the alphabet hub."}
        </p>
        {missedFlash.length > 0 ? (
          <p className="mt-2 text-sm text-ink/75">
            Missed items will resurface in later recall: {missedFlash.join(", ")}.
          </p>
        ) : null}
        <div className="mt-8 flex flex-col gap-3">
          {next ? (
            <Link href={`/alphabet/g/${next.id}`} className="teacher-btn-primary w-full text-center">
              Next group · {next.titleEn}
            </Link>
          ) : null}
          <Link
            href={`/alphabet/practice/${group.id}`}
            className="teacher-btn-secondary w-full text-center"
          >
            Optional name and sound practice
          </Link>
          <Link href="/danh-van" className="teacher-btn-secondary w-full text-center">
            Ready to blend? Start Đánh Vần
          </Link>
          <Link href="/alphabet" className="teacher-btn-secondary w-full text-center">
            Back to Alphabet hub
          </Link>
          <Link href="/learn/u1-l01" className="text-center text-sm font-medium text-coral-ink underline">
            Optional preview · Saigon café Xin chào
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <BrandMark href="/alphabet" />
          <p className="quiet-label mt-3">
            Bảng chữ cái · Group {group.order}/{7}
            {group.polished ? "" : " · pattern draft"}
          </p>
          <h1 className="mt-1 font-display text-2xl text-ink">{group.titleEn}</h1>
          <p className="mt-1 text-sm text-ink/75">{group.focusEn}</p>
        </div>
        <Link
          href="/alphabet"
          className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-ink/75 ring-1 ring-[#e8d9c8]"
        >
          Exit
        </Link>
      </header>

      <div className="mb-4" aria-label="Lesson progress">
        <div className="mb-1 flex justify-between text-xs text-ink/75">
          <span>
            Step {stepIndex + 1} of {total}
          </span>
          <span>~{group.durationMin} min</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all motion-reduce:transition-none"
            style={{ width: `${Math.round(((stepIndex + 1) / total) * 100)}%` }}
          />
        </div>
      </div>

      <section className="ami-card px-4 py-5" aria-live="polite">
        {step.kind === "hear" ? (
          <>
            <p className="text-sm text-ink/75">{step.promptEn}</p>
            {step.promptVi ? (
              <p className="mt-1 text-sm text-ink/75" lang="vi">
                {step.promptVi}
              </p>
            ) : null}
            <p className="mt-6 text-center font-display text-6xl text-ink" lang="vi">
              {step.target}
            </p>
            {step.glossEn ? (
              <p className="mt-2 text-center text-sm text-ink/75">{step.glossEn}</p>
            ) : null}
            {getChartLetter(step.target) ? <LetterTeachCard grapheme={step.target} /> : null}
            <div className="mt-6">
              <ListenControls
                text={step.target}
                nativePath={step.nativePath}
                onListened={() => setHeard(true)}
              />
              <AudioStatusBadge status={step.audioStatus} />
            </div>
            {!heard ? (
              <button
                type="button"
                className="mt-3 w-full text-sm text-ink/75 underline"
                onClick={() => setHeard(true)}
              >
                Couldn’t hear · continue anyway
              </button>
            ) : null}
            <button
              type="button"
              className={`teacher-btn-primary mt-6 w-full ${heard ? "" : "pointer-events-none opacity-40"}`}
              disabled={!heard}
              onClick={finishHearAndAdvance}
            >
              Continue
            </button>
            <p className="mt-2 text-center text-xs text-ink/75">
              One Continue after listen — no second Next.
            </p>
          </>
        ) : null}

        {step.kind === "choose" || step.kind === "recall" ? (
          <>
            <p className="text-sm text-ink/75">{step.promptEn}</p>
            {"vowelHintEn" in step && step.vowelHintEn ? (
              <p className="mt-2 rounded-xl bg-soft px-3 py-2 text-xs text-ink/75">
                Vowel hint: {step.vowelHintEn}
              </p>
            ) : null}
            {step.kind === "choose" && step.audio ? (
              <div className="mt-4">
                <ListenControls text={step.audio} nativePath={step.nativePath} />
                {step.audioStatus ? <AudioStatusBadge status={step.audioStatus} /> : null}
              </div>
            ) : null}
            {step.kind === "recall" && missedFlash.length > 0 ? (
              <p className="mt-2 text-xs text-coral-ink">
                Reshuffling a miss when we can: {missedFlash.slice(0, 3).join(", ")}
              </p>
            ) : null}
            <ul className="mt-5 space-y-2">
              {(step.kind === "recall" ? recallChoices : step.choices).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={`w-full rounded-2xl px-4 py-3 text-left text-sm ring-1 transition ${
                      selectedId === c.id
                        ? solved && c.id === step.correctId
                          ? "bg-coral/15 ring-coral/40"
                          : "bg-ink/[0.04] ring-ink/20"
                        : "bg-soft ring-transparent hover:bg-paper"
                    }`}
                    onClick={() =>
                      onChoice(
                        c.id,
                        step.correctId,
                        step.kind === "choose" || step.kind === "recall"
                          ? c.id !== step.correctId
                            ? c.label
                            : undefined
                          : undefined,
                      )
                    }
                  >
                    <span className="font-medium text-ink" lang="vi">
                      {c.label}
                    </span>
                    {c.glossEn ? (
                      <span className="mt-0.5 block text-xs text-ink/75">{c.glossEn}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
            {feedback ? <p className="mt-3 text-sm text-ink/75">{feedback}</p> : null}
            {solved ? (
              <button type="button" className="teacher-btn-primary mt-6 w-full" onClick={advance}>
                Next
              </button>
            ) : (
              <p className="mt-4 text-xs text-ink/75">{step.hintEn}</p>
            )}
          </>
        ) : null}

        {step.kind === "say" ? (
          <>
            <p className="text-sm text-ink/75">{step.promptEn}</p>
            <p className="mt-6 text-center font-display text-5xl text-ink" lang="vi">
              {step.target}
            </p>
            {step.glossEn ? (
              <p className="mt-2 text-center text-sm text-ink/75">{step.glossEn}</p>
            ) : null}
            <div className="mt-4">
              <ListenControls text={step.target} nativePath={step.nativePath} />
              <AudioStatusBadge status={step.audioStatus} />
            </div>
            <div className="mt-6">
              <SpeakCompareAssess
                itemId={`alphabet-${group.id}-${step.id}`}
                expectedText={step.target}
                onPlayNative={() => {
                  const nativePath =
                    step.nativePath?.trim() || alphabetNativePathForGrapheme(step.target) || undefined;
                  return speakVietnamese(step.target, {
                    nativePath,
                    preferNative: Boolean(nativePath),
                  }).catch(() => {
                    stopSpeaking();
                  });
                }}
                onPracticed={() => {
                  setSpoke(true);
                  recordAlphabetSpeak(browserStore(), group.id, step.id, false);
                  setCoachCue(
                    buildAlphabetCoachCue({
                      feedback: null,
                      pitchVerdict: "inconclusive",
                      audioReason: "clean",
                      usedServerStt: false,
                    }).cueEn,
                  );
                }}
              />
            </div>
            <p className="mt-3 text-xs text-ink/75">{SOUTHERN_TONE_NOTE}</p>
            {coachCue ? (
              <p className="mt-2 rounded-xl bg-soft px-3 py-2 text-xs text-ink/75" role="status">
                {coachCue}
              </p>
            ) : null}
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                className={`teacher-btn-primary w-full ${spoke || skippedSpeak ? "" : "pointer-events-none opacity-40"}`}
                disabled={!spoke && !skippedSpeak}
                onClick={advance}
              >
                Continue
              </button>
              {!spoke ? (
                <button
                  type="button"
                  title="Skip speaking"
                  className="teacher-btn-secondary w-full"
                  onClick={() => {
                    setSkippedSpeak(true);
                    recordAlphabetSpeak(browserStore(), group.id, step.id, true);
                    setCoachCue("Speaking skipped — no pronunciation claim for this step.");
                  }}
                >
                  Skip speaking
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        {step.kind === "build" ? (
          <>
            <p className="text-sm text-ink/75">{step.promptEn}</p>
            <p className="mt-4 text-center font-display text-4xl text-ink" lang="vi">
              {buildPicks.join("") || "·"}
            </p>
            <p className="mt-1 text-center text-sm text-ink/75">{step.glossEn}</p>
            <div className="mt-4">
              <ListenControls text={step.target} nativePath={step.nativePath} />
              <AudioStatusBadge status={step.audioStatus} />
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {step.tiles.map((tile, i) => (
                <button
                  key={`${tile}-${i}`}
                  type="button"
                  className="min-w-[3rem] rounded-2xl bg-soft px-4 py-3 font-display text-2xl text-ink ring-1 ring-[#e8d9c8] transition hover:bg-paper"
                  lang="vi"
                  onClick={() => toggleBuildTile(tile, step.target)}
                >
                  {tile}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="mt-3 w-full text-sm text-ink/75 underline"
              onClick={() => {
                setBuildPicks([]);
                setFeedback(null);
                setSolved(false);
              }}
            >
              Clear
            </button>
            {feedback ? <p className="mt-3 text-sm text-ink/75">{feedback}</p> : null}
            {step.tonePreview ? (
              <div className="mt-5 rounded-2xl bg-soft px-3 py-3">
                <p className="text-xs text-ink/75">Tone preview</p>
                <p className="mt-1 font-display text-xl text-ink" lang="vi">
                  {step.tonePreview.base} → {step.tonePreview.toned}
                </p>
                <p className="mt-1 text-xs text-ink/75">{step.tonePreview.tipEn}</p>
                <ListenControls
                  text={step.tonePreview.toned}
                  nativePath={step.tonePreview.nativePath}
                />
                <AudioStatusBadge status={step.tonePreview.audioStatus} />
              </div>
            ) : null}
            {solved ? (
              <button type="button" className="teacher-btn-primary mt-6 w-full" onClick={advance}>
                Next
              </button>
            ) : null}
          </>
        ) : null}

        {step.kind === "scene" ? (
          <>
            <p className="quiet-label">{step.promptEn}</p>
            {step.promptVi ? (
              <p className="mt-1 text-sm text-ink/75" lang="vi">
                {step.promptVi}
              </p>
            ) : null}
            <p className="mt-4 font-display text-2xl text-ink">{step.captionEn}</p>
            <button type="button" className="teacher-btn-primary mt-8 w-full" onClick={advance}>
              Continue
            </button>
          </>
        ) : null}
      </section>

      {group.singBonus && group.singBonus.nativePath && stepIndex === total - 1 ? (
        <p className="mt-4 text-center text-xs text-ink/75">
          Sing bonus available after this step when audio plays — {group.singBonus.titleEn}.
        </p>
      ) : null}

      <p className="mt-6 text-center text-xs text-ink/75">
        No timers · no lives · no leaderboards · keyboard OK · mic optional
      </p>
    </div>
  );
}
