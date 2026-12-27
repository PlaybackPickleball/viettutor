"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader, minutesLeft } from "@/components/lesson/LessonHeader";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { browserStore } from "@/lib/experience/store";
import { CAFE_STEP_TOTAL, loadResume, touchGuidedActivity } from "@/lib/experience/resume";
import { forgetTabPage } from "@/lib/nav/memory";
import {
  isJourneyLessonComplete,
  loadJourneyProgress,
  markJourneyLessonComplete,
} from "@/lib/journey";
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

/** The /learn/u1-l01 lesson: say hello at a Saigon café. */
export function SaigonCafeXinChaoClient() {
  const [step, setStep] = useState<Step>("scene");
  const [ready, setReady] = useState(false);
  const [wasComplete, setWasComplete] = useState(false);
  const [workerWave, setWorkerWave] = useState(false);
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
  const gradedRef = useRef(false);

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
    if (!gradedRef.current) {
      markJourneyLessonComplete(SAIGON_CAFE_LESSON_ID);
      gradedRef.current = true;
    }
    forgetTabPage(`/learn/${SAIGON_CAFE_LESSON_ID}`);
    go("finish");
  }

  function checkBuild() {
    if (tilesMatchGreeting(buildTiles)) {
      setFeedback("Nice. Xin chào!");
      setWorkerWave(true);
      window.setTimeout(() => go("challenge"), 700);
      return;
    }
    setFeedback(gradeXinChaoGreeting(buildTiles.join(" ")).hint ?? "Try Xin, then chào.");
  }

  function checkChallenge() {
    const source = showTyped ? typed : challengeTiles.join(" ");
    const grade = gradeXinChaoGreeting(source);
    if (grade.ok) {
      setFeedback(null);
      finishMission();
      return;
    }
    setFeedback(grade.hint);
  }

  if (!ready) {
    return (
      <div className="studio-shell scene-wash" role="status">
        <BrandMark />
        <p className="mt-10 text-ink/75">Opening the café…</p>
      </div>
    );
  }

  const stepIndex = SAVED_STEPS.indexOf(step);
  const showSteps = stepIndex >= 0;
  const picked = step === "build" ? buildTiles : challengeTiles;
  const setPicked = step === "build" ? setBuildTiles : setChallengeTiles;

  return (
    <div className="studio-shell scene-wash">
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
          <CafeScene waving={false} />
          <h2 id={liveId} className="mt-5 font-display text-xl text-ink">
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
          <CafeScene waving={workerWave && step === "build"} />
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
                className="mt-2 w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink outline-none ring-coral/40 focus:ring-2"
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
          <CafeScene waving />
          <h2 className="font-display text-2xl text-ink">You can now say hello in Vietnamese</h2>
          <ListenControls text={SAIGON_CAFE_GREETING} />
          <p className="text-sm text-ink/75">Your progress is saved.</p>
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
            disabled={step === "challenge" && showTyped ? !typed.trim() : picked.length === 0 || (step === "build" && workerWave)}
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
            <Link href={`/learn/${SAIGON_CAFE_NEXT_LESSON_ID}`} className="teacher-btn-primary w-full text-center">
              Next: Tôi tên là…
            </Link>
            <button type="button" className="text-link" onClick={() => setStep("vowel")}>
              Practice the vowel a
            </button>
          </>
        )}
      </LessonAction>
    </div>
  );
}

function CafeScene({ waving }: { waving?: boolean }) {
  return (
    <div
      className="relative mx-auto flex h-36 max-w-sm items-end justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#f3e4d2] via-[#efe0cc] to-[#e8d4bc] ring-1 ring-[#e0d0bc]"
      aria-hidden
    >
      <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#d9b896]/50 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-6 bg-[#c4a882]/40" />
      <div
        className={`relative mb-2 flex flex-col items-center transition-transform duration-500 motion-reduce:transition-none ${
          waving ? "translate-y-[-2px]" : ""
        }`}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#f7ebe0] ring-2 ring-coral/40">
          <span className="relative block h-3 w-8">
            <span className="absolute left-0 top-0 h-1.5 w-1.5 rounded-full bg-ink/50" />
            <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-ink/50" />
            <span
              className={`absolute bottom-0 left-1/2 h-1.5 w-4 -translate-x-1/2 rounded-full bg-coral/80 transition motion-reduce:transition-none ${
                waving ? "scale-x-110" : "scale-x-75 opacity-70"
              }`}
            />
          </span>
        </div>
        <div className="mt-1 h-16 w-20 rounded-t-[2rem] bg-coral/85" />
        <p
          className={`absolute -right-2 top-2 rounded-full bg-paper px-2 py-0.5 text-xs text-ink/75 shadow-sm transition motion-reduce:transition-none ${
            waving ? "opacity-100" : "opacity-0"
          }`}
          lang="vi"
        >
          Xin chào!
        </p>
      </div>
    </div>
  );
}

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

function TileBank({
  bank,
  used,
  onTap,
}: {
  bank: string[];
  used: string[];
  onTap: (tile: string) => void;
}) {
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
            className="ami-card px-3 py-4 text-center font-hand text-2xl text-ink transition hover:bg-paper disabled:opacity-35"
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
