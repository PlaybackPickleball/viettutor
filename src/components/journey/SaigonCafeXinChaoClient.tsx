"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonResult } from "@/components/lesson/LessonResult";
import { withReplay } from "@/components/lesson/withReplay";
import { LessonHeader, minutesLeft } from "@/components/lesson/LessonHeader";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { browserStore } from "@/lib/experience/store";
import { finishLessonScore, markFirstAnswer, startLessonScore, type LessonScore } from "@/lib/learn/stars";
import { CAFE_STEP_TOTAL, loadResume, touchGuidedActivity } from "@/lib/experience/resume";
import { forgetTabPage } from "@/lib/nav/memory";
import { isJourneyLessonComplete, loadJourneyProgress, markJourneyLessonComplete } from "@/lib/journey";
import {
  SAIGON_CAFE_GREETING,
  SAIGON_CAFE_LESSON_ID,
  SAIGON_CAFE_NEXT_LESSON_ID,
  gradeXinChaoGreeting,
  tilesMatchGreeting,
  xinChaoTileBank,
} from "@/lib/journey/saigonCafeXinChao";
import { stopSpeaking } from "@/lib/audio";

type Step = "scene" | "build" | "challenge" | "finish" | "vowel";

/** The steps that are saved, in order. */
const SAVED_STEPS: Step[] = ["scene", "build", "challenge"];

function SaigonCafeXinChao({ onReplay }: { onReplay: () => void }) {
  const [step, setStep] = useState<Step>("scene");
  const [ready, setReady] = useState(false);
  const [wasComplete, setWasComplete] = useState(false);
  const [greeted, setGreeted] = useState(false);
  const [noAudio, setNoAudio] = useState(false);
  const [playOnOpen, setPlayOnOpen] = useState(false);
  const listenRef = useRef<ListenControlsHandle | null>(null);
  const [buildTiles, setBuildTiles] = useState<string[]>([]);
  const [challengeTiles, setChallengeTiles] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [showTyped, setShowTyped] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const bank = useMemo(() => xinChaoTileBank(7), []);
  const liveId = useId();
  const [score, setScore] = useState<LessonScore | null>(null);

  usePracticeClock(true);

  useEffect(() => {
    const journey = loadJourneyProgress();
    const lesson = {
      id: SAIGON_CAFE_LESSON_ID,
      unitId: "u1",
      order: 1,
      titleEn: "Xin chào · Sound a",
      durationMin: 4,
      kind: "live" as const,
      href: `/learn/${SAIGON_CAFE_LESSON_ID}`,
      engine: true as const,
    };
    const complete = isJourneyLessonComplete(lesson, journey);
    setWasComplete(complete);
    const saved = loadResume(browserStore()).guided;
    const savedIndex =
      !complete && saved?.lessonId === SAIGON_CAFE_LESSON_ID ? (saved.exerciseIndex ?? 0) : 0;
    const index = SAVED_STEPS[savedIndex] ? savedIndex : 0;
    setStep(SAVED_STEPS[index]!);
    startLessonScore(SAIGON_CAFE_LESSON_ID, index > 0);
    touchGuidedActivity(browserStore(), SAIGON_CAFE_LESSON_ID, index);
    setReady(true);
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    if (step !== "build" || !playOnOpen) return;
    setPlayOnOpen(false);
    void listenRef.current?.play(false);
  }, [step, playOnOpen]);

  function go(next: Step) {
    stopSpeaking();
    setFeedback(null);
    setStep(next);
    touchGuidedActivity(browserStore(), SAIGON_CAFE_LESSON_ID, Math.max(0, SAVED_STEPS.indexOf(next)));
  }

  function finishMission() {
    markJourneyLessonComplete(SAIGON_CAFE_LESSON_ID);
    setScore(finishLessonScore(SAIGON_CAFE_LESSON_ID));
    forgetTabPage(`/learn/${SAIGON_CAFE_LESSON_ID}`);
    go("finish");
  }

  function checkBuild() {
    const ok = tilesMatchGreeting(buildTiles);
    markFirstAnswer(SAIGON_CAFE_LESSON_ID, "build", ok);
    if (ok) {
      setFeedback("Nice. Xin chào!");
      setGreeted(true);
      window.setTimeout(() => go("challenge"), 700);
      return;
    }
    setFeedback(gradeXinChaoGreeting(buildTiles.join(" ")).hint ?? "Try Xin, then chào.");
  }

  function checkChallenge() {
    const source = showTyped ? typed : challengeTiles.join(" ");
    const grade = gradeXinChaoGreeting(source);
    markFirstAnswer(SAIGON_CAFE_LESSON_ID, "challenge", grade.ok);
    if (grade.ok) {
      setFeedback(null);
      finishMission();
      return;
    }
    setFeedback(grade.hint);
  }

  if (!ready) {
    return (
      <div className="studio-shell" role="status">
        <div className="top-bar">
          <BrandMark />
        </div>
        <p className="mt-10 text-ink/75">Opening the café…</p>
      </div>
    );
  }

  const stepIndex = SAVED_STEPS.indexOf(step);
  const showSteps = stepIndex >= 0;
  const picked = step === "build" ? buildTiles : challengeTiles;
  const setPicked = step === "build" ? setBuildTiles : setChallengeTiles;

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref="/learn"
        backLabel="Learn"
        title={step === "vowel" ? "Practice the vowel a" : "Say hello at a Saigon café"}
        step={showSteps ? stepIndex + 1 : undefined}
        total={showSteps ? CAFE_STEP_TOTAL : undefined}
        minutesLeft={showSteps ? minutesLeft(4, stepIndex, CAFE_STEP_TOTAL) : undefined}
      />

      {step === "scene" ? (
        <section aria-labelledby={liveId}>
          <h2 id={liveId} className="font-display text-xl text-ink">
            A café worker looks up as you walk in.
          </h2>
          <p className="mt-2 text-ink/80">Learn one greeting to open the conversation.</p>
          {wasComplete ? (
            <p className="mt-3 text-sm text-ink/75">You’ve finished this before. Replay it any time.</p>
          ) : null}
        </section>
      ) : null}

      {step === "build" || step === "challenge" ? (
        <section className="space-y-4" aria-live="polite">
          <h2 className="font-display text-xl text-ink">
            {step === "build" ? "Build the greeting you hear" : "Your turn: greet them"}
          </h2>
          {step === "build" ? (
            noAudio ? (
              <p className="text-ink/80">
                The greeting is <span lang="vi">Xin chào</span>.
              </p>
            ) : (
              <ListenControls
                ref={listenRef}
                text={SAIGON_CAFE_GREETING}
                onContinueWithoutAudio={() => setNoAudio(true)}
              />
            )
          ) : null}
          {step === "challenge" && showTyped ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="cafe-greeting" className="quiet-label">
                  Your greeting
                </label>
                <KeyboardSetupLink />
              </div>
              <input
                id="cafe-greeting"
                type="text"
                lang="vi"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value.normalize("NFC"));
                  setFeedback(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") checkChallenge();
                }}
                placeholder="Type with marks…"
                className="field mt-2 font-hand text-3xl"
                autoFocus
              />
            </div>
          ) : (
            <>
              <AssembledPhrase tiles={picked} onClear={() => setPicked([])} blank={step === "challenge"} />
              <TileBank
                bank={bank}
                used={picked}
                onTap={(tile) => {
                  setFeedback(null);
                  setPicked((t) => [...t, tile]);
                }}
              />
            </>
          )}
          {step === "challenge" ? (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setShowTyped((v) => !v);
                setTyped("");
                setFeedback(null);
              }}
            >
              {showTyped ? "Use the tiles instead" : "Type it instead"}
            </button>
          ) : null}
          {feedback ? (
            <p className="rounded-2xl bg-soft px-4 py-3 text-sm text-ink" role="status">
              {feedback}
            </p>
          ) : null}
        </section>
      ) : null}

      {step === "finish" ? (
        <section className="space-y-4 animate-riseIn">
          <LessonResult lessonId={SAIGON_CAFE_LESSON_ID} {...score}>
            <h2 className="text-center font-display text-xl text-ink">You can now say hello in Vietnamese</h2>
            <ListenControls className="justify-center" text={SAIGON_CAFE_GREETING} />
          </LessonResult>
        </section>
      ) : null}

      {step === "vowel" ? (
        <section className="space-y-4 text-center">
          <p className="text-ink/80">Open your mouth and say “ah”.</p>
          <p className="font-hand text-6xl text-ink" lang="vi">
            a
          </p>
          <ListenControls text="a" className="justify-center" />
        </section>
      ) : null}

      <LessonAction>
        {step === "scene" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => {
              setPlayOnOpen(true);
              go("build");
            }}
          >
            Hear the greeting
          </button>
        ) : step === "build" || step === "challenge" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={
              step === "challenge" && showTyped
                ? !typed.trim()
                : picked.length === 0 || (step === "build" && greeted)
            }
            onClick={step === "build" ? checkBuild : checkChallenge}
          >
            Check
          </button>
        ) : step === "vowel" ? (
          <button type="button" className="teacher-btn-primary w-full" onClick={() => setStep("finish")}>
            Back to finish
          </button>
        ) : (
          <>
            <Link
              href={`/learn/${SAIGON_CAFE_NEXT_LESSON_ID}`}
              className="teacher-btn-primary w-full text-center"
            >
              Next: Tôi tên là…
            </Link>
            <div className="flex justify-center gap-6">
              <button type="button" className="text-link" onClick={onReplay}>
                Play again
              </button>
              <button type="button" className="text-link" onClick={() => setStep("vowel")}>
                Practice the vowel a
              </button>
            </div>
          </>
        )}
      </LessonAction>
    </div>
  );
}

/** The /learn/u1-l01 lesson: say hello at a Saigon café. */
export const SaigonCafeXinChaoClient = withReplay(SaigonCafeXinChao);

function AssembledPhrase({
  tiles,
  onClear,
  blank,
}: {
  tiles: string[];
  onClear: () => void;
  blank?: boolean;
}) {
  return (
    <div className="flex min-h-[3.5rem] items-center justify-between gap-2 rounded-2xl bg-soft px-4 py-3">
      <p className="font-hand text-3xl text-ink" lang="vi">
        {tiles.length ? tiles.join(" ") : blank ? "· · ·" : "Tap tiles…"}
      </p>
      {tiles.length ? (
        <button type="button" className="text-link" onClick={onClear}>
          Clear
        </button>
      ) : null}
    </div>
  );
}

function TileBank({ bank, used, onTap }: { bank: string[]; used: string[]; onTap: (tile: string) => void }) {
  const remaining = useMemo(() => {
    const left = [...bank];
    for (const u of used) {
      const i = left.indexOf(u);
      if (i >= 0) left.splice(i, 1);
    }
    return left;
  }, [bank, used]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= bank.length) {
        const tile = bank[n - 1];
        if (tile && remaining.includes(tile)) onTap(tile);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bank, remaining, onTap]);

  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Word tiles">
      {bank.map((tile, i) => {
        const stillAvailable = remaining.includes(tile);
        return (
          <button
            key={`${tile}-${i}`}
            type="button"
            disabled={!stillAvailable}
            className="answer px-3 py-4 text-center font-hand text-2xl disabled:opacity-35"
            lang="vi"
            onClick={() => onTap(tile)}
          >
            <span className="block">{tile}</span>
            <span className="mt-1 hidden text-xs font-sans text-ink/75 sm:block">Key {i + 1}</span>
          </button>
        );
      })}
    </div>
  );
}
