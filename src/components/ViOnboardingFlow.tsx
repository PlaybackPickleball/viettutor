"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { HeroArt } from "@/components/ui/HeroArt";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { pickRecorderMime } from "@/lib/audioRecord";
import { chooseTrack } from "@/lib/experience/resume";
import { browserStore } from "@/lib/experience/store";
import {
  VI_GOALS,
  VI_LEVEL_OPTIONS,
  VI_ONBOARDING_DRAFT_KEY,
  canLeaveViGoals,
  completeViOnboarding,
  toggleViGoal,
  viOnboardingStartHref,
  viOnboardingTrack,
  type ViGoalId,
  type ViLevelId,
  type ViStart,
} from "@/lib/viOnboarding";

const MINUTES = [5, 10, 15, 20] as const;

export function ViOnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<ViGoalId[]>([]);
  const [level, setLevel] = useState<ViLevelId>("none");
  const [minutes, setMinutes] = useState<(typeof MINUTES)[number]>(10);
  const [mic, setMic] = useState<"granted" | "listening_only" | null>(null);
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [start, setStart] = useState<ViStart | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(VI_ONBOARDING_DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as {
          step?: number;
          goals?: ViGoalId[];
          level?: ViLevelId;
          minutes?: (typeof MINUTES)[number];
          mic?: "granted" | "listening_only" | null;
          start?: ViStart | null;
        };
        if (typeof draft.step === "number") setStep(Math.min(4, Math.max(0, draft.step)));
        if (Array.isArray(draft.goals)) {
          setGoals(draft.goals.filter((goal) => VI_GOALS.some((option) => option.id === goal)));
        }
        if (draft.level && VI_LEVEL_OPTIONS.some((option) => option.id === draft.level)) {
          setLevel(draft.level);
        }
        if (draft.minutes && MINUTES.includes(draft.minutes)) setMinutes(draft.minutes);
        if (draft.mic) setMic(draft.mic);
        if (draft.start === "alphabet" || draft.start === "family_inbox") setStart(draft.start);
      }
    } catch {
      /* keep the blank setup */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(
      VI_ONBOARDING_DRAFT_KEY,
      JSON.stringify({ step, goals, level, minutes, mic, start }),
    );
  }, [hydrated, step, goals, level, minutes, mic, start]);

  function finish(micStatus: "granted" | "listening_only") {
    localStorage.removeItem(VI_ONBOARDING_DRAFT_KEY);
    completeViOnboarding({
      dailyMinutes: minutes,
      mic: micStatus,
      goals,
      level,
    });
    chooseTrack(browserStore(), viOnboardingTrack(goals, start));
    router.push(viOnboardingStartHref(goals, start));
  }

  async function testMic() {
    setMicError(null);
    setRecording(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickRecorderMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      const stopped = new Promise<void>((resolve) => {
        recorder.addEventListener("stop", () => resolve(), { once: true });
      });
      recorder.start();
      await new Promise((r) => setTimeout(r, 1400));
      recorder.stop();
      await stopped;
      stream.getTracks().forEach((t) => t.stop());
      setMic("granted");
      setRecording(false);
    } catch {
      setRecording(false);
      setMic("listening_only");
      setMicError("The microphone isn’t available. You can still listen and write.");
    }
  }

  return (
    <div className="studio-shell animate-riseIn">
      <div className="top-bar justify-between gap-3">
        <BrandMark />
        <p className="text-xs font-medium text-ink/75">Step {step + 1} of 5</p>
      </div>
      <ProgressBar value={step + 1} total={5} className="mt-3" />
      <HeroArt scene="passport" size="short" className="mt-3" />
      <h1 className="mt-4 font-display text-2xl text-ink">A few steps first</h1>

      {step === 0 ? (
        <section className="ami-card mt-4 px-4 py-4">
          <p className="quiet-label">Dialect</p>
          <p className="mt-2 font-display text-lg text-ink">Southern Vietnamese first</p>
          <p className="mt-2 text-sm text-ink/75">
            ẤMi Viet teaches the Southern accent, giọng Nam. You’ll hear it in every lesson.
          </p>
          <button type="button" className="teacher-btn-primary mt-5 w-full" onClick={() => setStep(1)}>
            Continue
          </button>
          <Link href="/welcome" className="teacher-btn-secondary mt-3 block w-full text-center">
            Back
          </Link>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="ami-card mt-4 px-4 py-4">
          <p className="quiet-label">Goals</p>
          <p className="mt-2 font-display text-lg text-ink">What do you want Vietnamese for?</p>
          <p className="mt-1 text-sm text-ink/75">Pick one or more.</p>
          <fieldset className="mt-4 space-y-2">
            <legend className="sr-only">Goals</legend>
            {VI_GOALS.map((goal) => (
              <label
                key={goal.id}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-rule px-3 py-2 ${
                  goals.includes(goal.id) ? "!border-coral bg-coral-soft" : ""
                }`}
              >
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-coral"
                  checked={goals.includes(goal.id)}
                  onChange={() => setGoals(toggleViGoal(goals, goal.id))}
                />
                <span className="text-sm text-ink">{goal.label}</span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="teacher-btn-primary mt-5 w-full"
            disabled={!canLeaveViGoals(goals)}
            onClick={() => setStep(2)}
          >
            Continue
          </button>
          <button type="button" className="teacher-btn-secondary mt-3 w-full" onClick={() => setStep(0)}>
            Back
          </button>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="ami-card mt-4 px-4 py-4">
          <p className="quiet-label">Starting point</p>
          <p className="mt-2 font-display text-lg text-ink">Where are you now?</p>
          <div className="mt-4 space-y-2">
            {VI_LEVEL_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className="answer w-full text-left text-sm"
                data-answer={level === option.id ? "picked" : undefined}
                onClick={() => setLevel(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button type="button" className="teacher-btn-primary mt-5 w-full" onClick={() => setStep(3)}>
            Continue
          </button>
          <button type="button" className="teacher-btn-secondary mt-3 w-full" onClick={() => setStep(1)}>
            Back
          </button>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="ami-card mt-4 px-4 py-4">
          <p className="quiet-label">Daily practice</p>
          <p className="mt-2 font-display text-lg text-ink">How many minutes today?</p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                className="answer !px-1 text-center text-sm font-medium"
                data-answer={minutes === m ? "picked" : undefined}
                onClick={() => setMinutes(m)}
              >
                {m}m
              </button>
            ))}
          </div>
          <button type="button" className="teacher-btn-primary mt-5 w-full" onClick={() => setStep(4)}>
            Continue
          </button>
          <button type="button" className="teacher-btn-secondary mt-3 w-full" onClick={() => setStep(2)}>
            Back
          </button>
        </section>
      ) : null}

      {step === 4 ? (
        <section className="ami-card mt-4 px-4 py-4">
          <p className="quiet-label">Microphone</p>
          <p className="mt-2 font-display text-lg text-ink">Optional mic check</p>
          <p className="mt-2 text-sm text-ink/75">
            You can record yourself and compare by ear. Speaking is always optional.
          </p>
          <button
            type="button"
            className="teacher-btn-primary mt-5 w-full"
            disabled={recording}
            onClick={() => void testMic()}
          >
            {recording ? "Listening…" : mic === "granted" ? "Microphone works" : "Test microphone"}
          </button>
          {micError ? <p className="mt-2 text-sm text-coral-ink">{micError}</p> : null}
          <button
            type="button"
            className="teacher-btn-secondary mt-3 w-full"
            onClick={() => finish(mic ?? "listening_only")}
          >
            {mic === "granted" ? "Start learning" : "Skip and start learning"}
          </button>
          <button type="button" className="teacher-btn-secondary mt-3 w-full" onClick={() => setStep(3)}>
            Back
          </button>
        </section>
      ) : null}
    </div>
  );
}
