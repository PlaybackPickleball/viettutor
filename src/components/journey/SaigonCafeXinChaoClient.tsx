"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { browserStore } from "@/lib/experience/store";
import { touchGuidedActivity } from "@/lib/experience/resume";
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
import { speakVietnamese, stopSpeaking } from "@/lib/audio";

type Step = "scene" | "build" | "challenge" | "finish" | "vowel";

/**
 * Pilot mission for /learn/u1-l01 only — Say hello at a Saigon café.
 * Same lesson id / progress / next lesson; does not rewrite the journey engine.
 */
export function SaigonCafeXinChaoClient() {
  const [step, setStep] = useState<Step>("scene");
  const [ready, setReady] = useState(false);
  const [wasComplete, setWasComplete] = useState(false);
  const [workerWave, setWorkerWave] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [buildTiles, setBuildTiles] = useState<string[]>([]);
  const [challengeTiles, setChallengeTiles] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [showTyped, setShowTyped] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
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
    setWasComplete(isJourneyLessonComplete(lesson, journey));
    touchGuidedActivity(browserStore(), SAIGON_CAFE_LESSON_ID, 0);
    setReady(true);
    return () => stopSpeaking();
  }, []);

  const playGreeting = useCallback(async (slow = false) => {
    setAudioError(null);
    setAudioBusy(true);
    try {
      await speakVietnamese(SAIGON_CAFE_GREETING, { slow });
    } catch {
      setAudioError("Audio didn’t play. Retry when you’re ready.");
    } finally {
      setAudioBusy(false);
    }
  }, []);

  function finishMission() {
    if (!gradedRef.current) {
      markJourneyLessonComplete(SAIGON_CAFE_LESSON_ID);
      gradedRef.current = true;
    }
    touchGuidedActivity(browserStore(), SAIGON_CAFE_LESSON_ID, 0);
    setStep("finish");
  }

  function checkBuild() {
    if (tilesMatchGreeting(buildTiles)) {
      setFeedback("Nice — Xin chào.");
      setWorkerWave(true);
      window.setTimeout(() => setStep("challenge"), 700);
      return;
    }
    setMisses((m) => m + 1);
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
    setMisses((m) => m + 1);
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

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <BrandMark />
          <p className="quiet-label mt-3">Unit 1 · Discover · pilot</p>
          <h1 className="mt-1 font-display text-2xl text-ink sm:text-3xl">
            {step === "vowel" ? "Practice the vowel a" : "Say hello at a Saigon café"}
          </h1>
          <p className="mt-1 text-sm text-ink/75" lang="vi">
            Xin chào · Southern first
          </p>
        </div>
        <Link href="/learn" className="teacher-btn-secondary px-4 py-2 text-sm">
          Learn
        </Link>
      </header>

      {step === "scene" ? (
        <section className="ami-card relative overflow-hidden px-4 py-6" aria-labelledby={liveId}>
          <CafeScene waving={false} />
          <p id={liveId} className="mt-5 font-display text-xl text-ink">
            A café worker looks up as you walk in.
          </p>
          <p className="mt-2 text-sm text-ink/75">
            One greeting opens the conversation — about a minute.
          </p>
          <button
            type="button"
            className="teacher-btn-primary mt-6 w-full"
            onClick={() => {
              setStep("build");
              void playGreeting(false);
            }}
          >
            Hear the greeting
          </button>
          {wasComplete ? (
            <p className="mt-3 text-center text-xs text-ink/75">
              You’ve finished this before — replay anytime (no extra XP).
            </p>
          ) : null}
        </section>
      ) : null}

      {step === "build" ? (
        <section className="space-y-4" aria-live="polite">
          <CafeScene waving={workerWave} />
          <p className="font-display text-xl text-ink">Build the greeting</p>
          <p className="text-sm text-ink/75">
            Listen, then tap the tiles in order — keyboard works too (1–4).
          </p>
          <AudioRow
            busy={audioBusy}
            error={audioError}
            onPlay={() => void playGreeting(false)}
            onSlow={() => void playGreeting(true)}
          />
          <AssembledPhrase tiles={buildTiles} onClear={() => setBuildTiles([])} />
          <TileBank
            bank={bank}
            used={buildTiles}
            onTap={(tile) => {
              setFeedback(null);
              setBuildTiles((t) => [...t, tile]);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="teacher-btn-secondary"
              onClick={() => {
                setBuildTiles((t) => t.slice(0, -1));
                setFeedback(null);
              }}
            >
              Undo
            </button>
            <button
              type="button"
              className="teacher-btn-primary flex-1"
              disabled={buildTiles.length === 0}
              onClick={checkBuild}
            >
              Check
            </button>
          </div>
          {feedback ? <p className="text-sm text-ink/75">{feedback}</p> : null}
          {workerWave ? (
            <p className="text-center text-sm text-coral-ink" lang="vi">
              Worker: Xin chào! ★
            </p>
          ) : null}
        </section>
      ) : null}

      {step === "challenge" ? (
        <section className="space-y-4" aria-live="polite">
          <CafeScene waving={false} />
          <p className="font-display text-xl text-ink">Your turn — greet them</p>
          <p className="text-sm text-ink/75">
            No translation on this step. Word tiles first; typing is optional.
          </p>
          <AssembledPhrase tiles={challengeTiles} onClear={() => setChallengeTiles([])} blank />
          {!showTyped ? (
            <>
              <TileBank
                bank={bank}
                used={challengeTiles}
                onTap={(tile) => {
                  setFeedback(null);
                  setChallengeTiles((t) => [...t, tile]);
                }}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="teacher-btn-secondary"
                  onClick={() => {
                    setChallengeTiles((t) => t.slice(0, -1));
                    setFeedback(null);
                  }}
                >
                  Undo
                </button>
                <button
                  type="button"
                  className="teacher-btn-primary flex-1"
                  disabled={challengeTiles.length === 0}
                  onClick={checkChallenge}
                >
                  Check
                </button>
              </div>
              <button
                type="button"
                className="text-sm text-ink/75 underline-offset-2 hover:underline"
                onClick={() => {
                  setShowTyped(true);
                  setTyped("");
                  setFeedback(null);
                }}
              >
                Prefer to type instead
              </button>
              <Link
                href="/keyboard?from=/learn/u1-l01"
                data-keyboard-guide-entry=""
                className="mt-2 inline-flex min-h-12 items-center text-base font-medium text-coral-ink underline-offset-2 hover:underline"
              >
                Set up Vietnamese typing
              </Link>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="quiet-label">Your greeting</span>
                <KeyboardSetupLink />
              </div>
              <label className="block">
                <span className="sr-only">Your greeting</span>
                <input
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
                  placeholder="Type with diacritics…"
                  className="mt-2 w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink outline-none ring-coral/40 focus:ring-2"
                  autoFocus
                />
              </label>
              <Link
                href="/keyboard?from=/learn/u1-l01"
                data-keyboard-guide-entry=""
                className="inline-flex min-h-12 items-center text-base font-medium text-coral-ink underline-offset-2 hover:underline"
              >
                Set up Vietnamese typing
              </Link>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="teacher-btn-secondary"
                  onClick={() => {
                    setShowTyped(false);
                    setTyped("");
                    setFeedback(null);
                  }}
                >
                  Back to tiles
                </button>
                <button
                  type="button"
                  className="teacher-btn-primary flex-1"
                  disabled={!typed.trim()}
                  onClick={checkChallenge}
                >
                  Check
                </button>
              </div>
            </>
          )}
          {feedback ? (
            <p className="rounded-2xl bg-soft px-4 py-3 text-sm text-ink/75" role="status">
              {feedback}
            </p>
          ) : null}
        </section>
      ) : null}

      {step === "finish" ? (
        <section className="ami-card space-y-4 px-4 py-6 animate-riseIn">
          <CafeScene waving />
          <h2 className="font-display text-2xl text-ink">You can now say hello in Vietnamese</h2>
          <p className="text-sm text-ink/75" lang="vi">
            Xin chào — Southern café greeting.
          </p>
          <AudioRow
            busy={audioBusy}
            error={audioError}
            onPlay={() => void playGreeting(false)}
            onSlow={() => void playGreeting(true)}
            playLabel="Replay Xin chào"
          />
          <Link
            href={`/learn/${SAIGON_CAFE_NEXT_LESSON_ID}`}
            className="teacher-btn-primary flex w-full justify-center text-center"
          >
            Next: Tôi tên là…
          </Link>
          <button
            type="button"
            className="w-full text-sm text-ink/75 underline-offset-2 hover:underline"
            onClick={() => setStep("vowel")}
          >
            Practice the vowel a (optional follow-up)
          </button>
          <p className="text-center text-xs text-ink/75">
            {wasComplete || gradedRef.current
              ? "Progress saved · replay does not add XP"
              : "Lesson stamped on Learn"}
          </p>
        </section>
      ) : null}

      {step === "vowel" ? (
        <section className="ami-card space-y-4 px-4 py-6">
          <p className="quiet-label">Optional follow-up</p>
          <p className="font-display text-xl text-ink">Practice the vowel a</p>
          <p className="text-sm text-ink/75">
            Open Southern “ah” — labeled practice only, not the greeting check.
          </p>
          <p className="text-center font-hand text-6xl text-ink" lang="vi">
            a
          </p>
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={audioBusy}
            onClick={() => {
              setAudioError(null);
              setAudioBusy(true);
              void speakVietnamese("a", {})
                .catch(() => setAudioError("Audio didn’t play. Retry when you’re ready."))
                .finally(() => setAudioBusy(false));
            }}
          >
            {audioBusy ? "Playing…" : audioError ? "Retry a" : "Hear a"}
          </button>
          {audioError ? (
            <p className="text-sm text-coral-ink" role="alert">
              {audioError}
            </p>
          ) : null}
          <button type="button" className="teacher-btn-secondary w-full" onClick={() => setStep("finish")}>
            Back to finish
          </button>
        </section>
      ) : null}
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

function AudioRow({
  busy,
  error,
  onPlay,
  onSlow,
  playLabel = "Play",
}: {
  busy: boolean;
  error: string | null;
  onPlay: () => void;
  onSlow: () => void;
  playLabel?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="teacher-btn-primary flex-1" disabled={busy} onClick={onPlay}>
          {busy ? "Playing…" : error ? "Retry" : playLabel}
        </button>
        <button type="button" className="teacher-btn-secondary" disabled={busy} onClick={onSlow}>
          Slow
        </button>
      </div>
      {error ? (
        <p className="text-sm text-coral-ink" role="alert">
          {error}
        </p>
      ) : null}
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
        <button type="button" className="text-xs text-ink/75 underline" onClick={onClear}>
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
            <span className="mt-1 block text-xs font-sans text-ink/75">Key {i + 1}</span>
          </button>
        );
      })}
    </div>
  );
}
