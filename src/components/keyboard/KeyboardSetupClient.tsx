"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { PhoneIllustration } from "@/components/keyboard/PhoneIllustration";
import { TypingExerciseCard } from "@/components/keyboard/TypingExerciseCard";
import { ViDiacriticHelper } from "@/components/vi/ViDiacriticHelper";
import { suggestKeyboardDevice, type KeyboardDevice } from "@/lib/keyboard/device";
import {
  GBOARD_PLAY_URL,
  GBOARD_STEPS,
  IPHONE_STEPS,
  ONBOARDING_TEST,
  SAMSUNG_STEPS,
} from "@/lib/keyboard/lessons";
import {
  defaultKeyboardSetup,
  loadKeyboardSetup,
  safeKeyboardNext,
  saveKeyboardSetup,
  type KeyboardSetupRecord,
} from "@/lib/keyboard/store";

function illustrationRows(steps: readonly { highlight: string }[], index: number): string[] {
  const start = Math.max(0, index - 1);
  return steps.slice(start, start + 4).map((step) => step.highlight);
}

export function KeyboardSetupClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeKeyboardNext(searchParams.get("next"));
  const onboarding = searchParams.get("next") === "/onboarding";
  const [record, setRecord] = useState<KeyboardSetupRecord>(defaultKeyboardSetup);
  const [ready, setReady] = useState(false);
  const [suggested, setSuggested] = useState<KeyboardDevice>("desktop");
  const [showAll, setShowAll] = useState(false);
  const [desktopDraft, setDesktopDraft] = useState("");
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    const loaded = loadKeyboardSetup();
    setSuggested(
      suggestKeyboardDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints),
    );
    if (loaded.awaitingReturn && loaded.view === "steps") {
      const returned = { ...loaded, view: "ready" as const, awaitingReturn: false };
      saveKeyboardSetup(returned);
      setRecord(returned);
    } else {
      setRecord(loaded);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    function onReturn() {
      if (document.visibilityState !== "visible") return;
      const loaded = loadKeyboardSetup();
      if (!loaded.awaitingReturn) return;
      const returned = { ...loaded, view: "ready" as const, awaitingReturn: false };
      saveKeyboardSetup(returned);
      setRecord(returned);
    }
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("pageshow", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("pageshow", onReturn);
    };
  }, []);

  function update(patch: Partial<KeyboardSetupRecord>) {
    setRecord((current) => {
      const next = { ...current, ...patch };
      saveKeyboardSetup(next);
      return next;
    });
  }

  function leave(status: KeyboardSetupRecord["status"]) {
    update({ status, awaitingReturn: false, view: "device" });
    const fallback = searchParams.get("next") ? nextPath : "/practice";
    router.push(onboarding ? nextPath : fallback);
  }

  const steps = record.device === "android" ? GBOARD_STEPS : IPHONE_STEPS;
  const step = steps[Math.min(record.step, steps.length - 1)] ?? steps[0]!;
  const rows = useMemo(
    () => illustrationRows(steps, Math.min(record.step, steps.length - 1)),
    [steps, record.step],
  );

  if (!ready) {
    return (
      <div className="studio-shell scene-wash">
        <BrandMark />
        <p className="mt-8 text-ink/50">Loading keyboard setup…</p>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <BrandMark />
      <p className="quiet-label mt-5">Optional setup</p>
      <h1 className="mt-1 font-display text-3xl text-ink">Let&apos;s set up your Vietnamese keyboard</h1>
      <p className="mt-2 text-base leading-relaxed text-ink/70">
        Learning to type Vietnamese will help you practice spelling, communicate with family and
        write with the correct accents.
      </p>

      {record.view === "device" ? (
        <section className="mt-6">
          <div className="grid grid-cols-2 gap-3">
            <DeviceCard
              label="iPhone"
              selected={record.device === "iphone"}
              suggested={suggested === "iphone"}
              onClick={() => update({ device: "iphone", step: 0, view: "steps" })}
            />
            <DeviceCard
              label="Android"
              selected={record.device === "android"}
              suggested={suggested === "android"}
              onClick={() => update({ device: "android", step: 0, view: "steps" })}
            />
          </div>
          {suggested === "desktop" || record.device === "desktop" ? (
            <button
              type="button"
              className="teacher-btn-secondary mt-3 min-h-12 w-full"
              onClick={() => update({ device: "desktop", view: "desktop" })}
            >
              Practice with the Vietnamese character helper
            </button>
          ) : (
            <button
              type="button"
              className="mt-3 min-h-12 w-full text-sm text-ink/55 underline"
              onClick={() => update({ device: "desktop", view: "desktop" })}
            >
              Using a computer? Practice with the character helper
            </button>
          )}
          <button type="button" className="teacher-btn-secondary mt-4 min-h-12 w-full" onClick={() => leave("already")}>
            I already have a Vietnamese keyboard
          </button>
          <button type="button" className="teacher-btn-secondary mt-3 min-h-12 w-full" onClick={() => leave("skipped")}>
            Skip for now
          </button>
        </section>
      ) : null}

      {record.view === "steps" && record.device && record.device !== "desktop" ? (
        <section
          className="mt-6"
          onTouchStart={(e) => {
            touchX.current = e.changedTouches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchX.current;
            const end = e.changedTouches[0]?.clientX;
            touchX.current = null;
            if (start == null || end == null) return;
            const delta = end - start;
            if (delta < -40 && record.step < steps.length - 1) update({ step: record.step + 1 });
            if (delta > 40 && record.step > 0) update({ step: record.step - 1 });
          }}
        >
          <div className="mb-3 flex items-center justify-between text-sm text-ink/55">
            <span>
              Step {record.step + 1} / {steps.length}
            </span>
            <button type="button" className="min-h-12 text-coral underline" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show one step" : "View all steps"}
            </button>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink/10" aria-hidden>
            <div
              className="h-full rounded-full bg-coral"
              style={{ width: `${((record.step + 1) / steps.length) * 100}%` }}
            />
          </div>

          {showAll ? (
            <ol className="mt-4 space-y-2">
              {steps.map((item, index) => (
                <li key={item.title} className="rounded-2xl bg-soft px-3 py-3 text-sm text-ink">
                  <span className="font-medium">
                    {index + 1}. {item.title}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="ami-card mt-4 px-4 py-5">
              <p className="font-display text-2xl text-ink">
                {record.step + 1}. {step.title}
              </p>
              <p className="mt-2 text-sm text-ink/65">{step.detail}</p>
              <div className="mt-4">
                <PhoneIllustration
                  step={record.step + 1}
                  title={record.device === "iphone" ? "Settings" : "Gboard"}
                  rows={rows}
                  highlight={step.highlight}
                  platform={record.device}
                />
              </div>
            </div>
          )}

          {record.device === "iphone" ? (
            <p className="mt-4 text-sm text-ink/70">
              To switch keyboards, touch and hold the globe or emoji key, then choose Vietnamese.
            </p>
          ) : (
            <p className="mt-4 text-sm text-ink/70">
              In Gboard, touch and hold the space bar to switch languages.
            </p>
          )}

          {record.device === "android" ? (
            <details className="ami-card mt-4 px-4 py-4">
              <summary className="min-h-12 cursor-pointer font-medium text-ink">Samsung Keyboard</summary>
              <p className="mt-2 text-sm text-ink/65">
                Menus may vary by device and software version. These steps follow Samsung’s keyboard
                guide for the default Samsung Keyboard.
              </p>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink/75">
                {SAMSUNG_STEPS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
              <p className="mt-3 text-sm text-ink/65">
                Samsung switches languages with the language key. Space-bar swipe works only if that
                switching method is turned on.
              </p>
            </details>
          ) : null}

          {record.device === "android" ? (
            <p className="mt-3 text-sm text-ink/60">
              If Gboard is not on this phone, you can install it from{" "}
              <a
                href={GBOARD_PLAY_URL}
                className="font-medium text-coral underline"
                target="_blank"
                rel="noreferrer"
              >
                Google Play
              </a>
              . Installing is optional.
            </p>
          ) : null}

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="teacher-btn-secondary min-h-12 flex-1"
              disabled={record.step === 0}
              onClick={() => update({ step: record.step - 1 })}
            >
              Back
            </button>
            <button
              type="button"
              className="teacher-btn-primary min-h-12 flex-1"
              onClick={() => {
                if (record.step < steps.length - 1) update({ step: record.step + 1 });
                else update({ view: "ready", awaitingReturn: false });
              }}
            >
              {record.step < steps.length - 1 ? "Next" : "I finished these steps"}
            </button>
          </div>
          <button
            type="button"
            className="teacher-btn-secondary mt-3 min-h-12 w-full"
            onClick={() => update({ awaitingReturn: true })}
          >
            I am opening phone settings
          </button>
          <button type="button" className="mt-3 min-h-12 w-full text-sm text-ink/50 underline" onClick={() => update({ view: "device" })}>
            Choose a different device
          </button>
          <button type="button" className="teacher-btn-secondary mt-3 min-h-12 w-full" onClick={() => leave("skipped")}>
            Skip for now
          </button>
        </section>
      ) : null}

      {record.view === "ready" ? (
        <section className="ami-card mt-6 px-4 py-5">
          <h2 className="font-display text-2xl text-ink">Ready? Let&apos;s try your Vietnamese keyboard!</h2>
          <p className="mt-2 text-sm text-ink/65">
            This app cannot install or detect a system keyboard. Try one word yourself.
          </p>
          <button type="button" className="teacher-btn-primary mt-5 min-h-12 w-full" onClick={() => update({ view: "test" })}>
            Test my keyboard
          </button>
          <button
            type="button"
            className="teacher-btn-secondary mt-3 min-h-12 w-full"
            onClick={() => {
              setShowAll(false);
              update({ view: "steps", step: 0 });
            }}
          >
            Show instructions again
          </button>
          <button type="button" className="teacher-btn-secondary mt-3 min-h-12 w-full" onClick={() => leave("skipped")}>
            Skip for now
          </button>
        </section>
      ) : null}

      {record.view === "test" ? (
        <div className="mt-6">
          <TypingExerciseCard
            exercise={ONBOARDING_TEST}
            indexLabel="Keyboard test"
            continueLabel="Continue"
            onPassed={() => leave("tested")}
          />
          <button type="button" className="teacher-btn-secondary mt-3 min-h-12 w-full" onClick={() => leave("skipped")}>
            Skip for now
          </button>
        </div>
      ) : null}

      {record.view === "desktop" ? (
        <section className="ami-card mt-6 px-4 py-5">
          <h2 className="font-display text-2xl text-ink">Vietnamese character helper</h2>
          <p className="mt-2 text-sm text-ink/65">
            On a computer, tap a letter to insert it. This does not change your system keyboard.
          </p>
          <label className="mt-4 block">
            <span className="quiet-label">Practice</span>
            <input
              lang="vi"
              value={desktopDraft}
              onChange={(e) => setDesktopDraft(e.target.value)}
              className="mt-2 min-h-12 w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink"
              placeholder="Try ă or chào"
            />
          </label>
          <ViDiacriticHelper onInsert={(ch) => setDesktopDraft((value) => value + ch)} />
          <Link href="/keyboard/telex" className="teacher-btn-primary mt-4 min-h-12 w-full text-center">
            Learn Vietnamese Typing
          </Link>
          <button type="button" className="teacher-btn-secondary mt-3 min-h-12 w-full" onClick={() => leave("skipped")}>
            Skip for now
          </button>
        </section>
      ) : null}
    </div>
  );
}

function DeviceCard({
  label,
  selected,
  suggested,
  onClick,
}: {
  label: string;
  selected: boolean;
  suggested: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-28 rounded-[1.5rem] px-3 py-4 text-left ring-1 ${
        selected ? "bg-coral text-paper ring-coral" : "bg-paper text-ink ring-[#e8d9c8]"
      }`}
    >
      <span aria-hidden className="mb-3 block">
        {label === "iPhone" ? (
          <svg width="36" height="56" viewBox="0 0 36 56" fill="none">
            <rect x="3" y="2" width="30" height="52" rx="7" stroke="currentColor" strokeWidth="2" />
            <rect x="13" y="6" width="10" height="3" rx="1.5" fill="currentColor" />
          </svg>
        ) : (
          <svg width="36" height="56" viewBox="0 0 36 56" fill="none">
            <rect x="4" y="2" width="28" height="52" rx="5" stroke="currentColor" strokeWidth="2" />
            <circle cx="18" cy="48" r="2" fill="currentColor" />
          </svg>
        )}
      </span>
      <span className="block font-display text-2xl">{label}</span>
      {suggested ? <span className="mt-2 block text-xs opacity-80">Suggested for this browser</span> : null}
    </button>
  );
}
