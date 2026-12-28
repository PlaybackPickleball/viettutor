"use client";

import { prefersCalmMotion } from "@/lib/prefs/comfort";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { GuideIllustration } from "@/components/keyboard/GuideIllustration";
import { ViDiacriticHelper } from "@/components/vi/ViDiacriticHelper";
import { rememberKeyboardGuideReturn } from "@/components/keyboard/KeyboardGuideReturnFocus";
import { suggestKeyboardDevice } from "@/lib/keyboard/device";
import {
  ANDROID_GUIDE,
  GBOARD_HELP_URL,
  IPHONE_GUIDE,
  KEYBOARD_VIDEO_SRC,
} from "@/lib/keyboard/guideSteps";
import { gradeAnPractice, gradeChaoPractice } from "@/lib/keyboard/practice";
import { safeKeyboardNext } from "@/lib/keyboard/store";

const GUIDE_KEY = "ami-lingua.keyboard-guide.v1";

type Device = "iphone" | "android";

export function KeyboardGuideClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedFrom = searchParams.get("from") ?? searchParams.get("next");
  const [from, setFrom] = useState(() => safeKeyboardNext(requestedFrom));
  const [device, setDevice] = useState<Device>("iphone");
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [practiceFrame, setPracticeFrame] = useState(0);
  const [word, setWord] = useState("");
  const [message, setMessage] = useState("");
  const [passed, setPassed] = useState(false);
  const [chao, setChao] = useState("");
  const [chaoMessage, setChaoMessage] = useState("");
  const [showVideo, setShowVideo] = useState(false);
  const [ready, setReady] = useState(false);
  const composing = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const steps = device === "android" ? ANDROID_GUIDE : IPHONE_GUIDE;
  const atPractice = step >= steps.length;
  const current = atPractice ? null : steps[step]!;

  useEffect(() => {
    const suggested = suggestKeyboardDevice(
      navigator.userAgent,
      navigator.platform,
      navigator.maxTouchPoints,
    );
    let nextDevice: Device = suggested === "android" ? "android" : "iphone";
    let nextStep = 0;
    try {
      const raw = sessionStorage.getItem(GUIDE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { device?: Device; step?: number };
        if (saved.device === "iphone" || saved.device === "android") nextDevice = saved.device;
        const max = nextDevice === "android" ? ANDROID_GUIDE.length : IPHONE_GUIDE.length;
        if (typeof saved.step === "number" && saved.step >= 0) nextStep = Math.min(saved.step, max);
      }
    } catch {
      /* start fresh */
    }
    setDevice(nextDevice);
    setStep(nextStep);
    const restoredMax = nextDevice === "android" ? ANDROID_GUIDE.length : IPHONE_GUIDE.length;
    setPracticeFrame(nextStep >= restoredMax ? 2 : 0);
    if (requestedFrom) {
      setFrom(safeKeyboardNext(requestedFrom));
    } else {
      try {
        const savedFrom = sessionStorage.getItem("ami-lingua.keyboard-guide-from");
        if (savedFrom) setFrom(safeKeyboardNext(savedFrom));
      } catch {
        /* keep the default return path */
      }
    }
    setReady(true);
  }, [requestedFrom]);

  useEffect(() => {
    if (ready) closeRef.current?.focus();
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    sessionStorage.setItem(GUIDE_KEY, JSON.stringify({ device, step }));
    sessionStorage.setItem("ami-lingua.keyboard-guide-from", from);
  }, [device, step, from, ready]);

  useEffect(() => {
    function onHide() {
      if (!document.hidden) return;
      setPlaying(false);
      videoRef.current?.pause();
    }
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  useEffect(() => {
    if (!showVideo) return;
    const video = videoRef.current;
    if (!video) return;
    const start = device === "android" ? 33 : 0;
    const seek = () => {
      video.currentTime = start;
    };
    if (video.readyState >= 1) seek();
    else {
      video.addEventListener("loadedmetadata", seek, { once: true });
      video.load();
    }
    return () => video.removeEventListener("loadedmetadata", seek);
  }, [showVideo, device]);

  useEffect(() => {
    if (!playing) return;
    const reduced = prefersCalmMotion();
    const id = window.setInterval(() => {
      if (atPractice) {
        setPracticeFrame((frame) => {
          if (frame >= 2) {
            setPlaying(false);
            return 2;
          }
          return frame + 1;
        });
        return;
      }
      setStep((currentStep) => Math.min(steps.length, currentStep + 1));
    }, reduced ? 1600 : 1100);
    return () => window.clearInterval(id);
  }, [playing, atPractice, steps.length]);

  const tip = useMemo(() => {
    if (atPractice) return "Switch to Vietnamese Telex. Type awn without spaces.";
    if (device === "android") {
      return "These steps use Gboard. If you use another keyboard, its menus may differ. On Gboard, hold the comma and slide to Settings if the gear is hidden.";
    }
    return "Follow these steps in your iPhone Settings. Return here to practice. If Vietnamese is already enabled, check its layout for Telex.";
  }, [atPractice, device]);

  function choose(next: Device) {
    setPlaying(false);
    setDevice(next);
    setStep(0);
    setPracticeFrame(0);
    setWord("");
    setMessage("");
    setPassed(false);
    setShowVideo(false);
  }

  function closeGuide() {
    setPlaying(false);
    videoRef.current?.pause();
    const destination = from === "/" ? "/welcome" : from;
    rememberKeyboardGuideReturn(destination);
    router.push(destination);
  }

  function checkAn() {
    if (composing.current) return;
    const grade = gradeAnPractice(word);
    setMessage(grade.message);
    setPassed(grade.ok);
  }

  if (!ready) {
    return (
      <div className="studio-shell">
        <div className="top-bar">
          <BrandMark />
        </div>
        <p className="mt-8 text-base text-ink/75">Opening the typing guide…</p>
      </div>
    );
  }

  return (
    <div className="studio-shell pb-[max(2rem,env(safe-area-inset-bottom))] text-base">
      <div className="top-bar justify-between gap-3">
        <h1 className="font-display text-[1.0625rem] text-ink">Type in Vietnamese</h1>
        <button ref={closeRef} type="button" className="teacher-btn-secondary !text-sm" onClick={closeGuide}>
          Close
        </button>
      </div>
      <p className="mt-4 text-base text-ink/75">
        Keep your English keyboard and add Vietnamese for lessons and family messages.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Choose device">
        {(["iphone", "android"] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={device === item}
            className={`min-h-12 rounded-2xl text-base font-medium ${
              device === item ? "bg-coral-soft font-semibold text-coral-ink" : "bg-paper text-ink ring-1 ring-rule"
            }`}
            onClick={() => choose(item)}
          >
            {item === "iphone" ? "iPhone" : "Android"}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <p className="text-base font-medium text-ink">
          {atPractice ? "Try your first word" : current?.title}
        </p>
        <p className="mt-1 text-base text-ink/75">
          {atPractice ? "Type a, then w, then n. No spaces." : current?.detail}
        </p>
        <button
          type="button"
          className="mt-3 w-full"
          aria-label={atPractice ? "Replay typing demonstration" : "Next illustrated step"}
          onClick={() => {
            setPlaying(false);
            if (!atPractice) {
              setStep((value) => {
                const next = Math.min(steps.length, value + 1);
                if (next >= steps.length) setPracticeFrame(2);
                return next;
              });
            }
          }}
        >
          <GuideIllustration device={device} step={current} practiceFrame={practiceFrame} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          className="teacher-btn-secondary min-h-12"
          onClick={() => {
            setPlaying(false);
            if (step === 0) {
              closeGuide();
              return;
            }
            setStep((value) => Math.max(0, value - 1));
          }}
        >
          Back
        </button>
        <button
          type="button"
          className="teacher-btn-secondary min-h-12"
          onClick={() => {
            if (playing) {
              setPlaying(false);
              return;
            }
            if (atPractice) setPracticeFrame(0);
            setPlaying(true);
          }}
        >
          {playing ? "Pause" : atPractice ? "Replay" : "Play"}
        </button>
        <button
          type="button"
          className="teacher-btn-primary min-h-12"
          onClick={() => {
            setPlaying(false);
            if (atPractice) {
              document.getElementById("keyboard-practice")?.focus();
              return;
            }
            setStep((value) => {
              const next = value + 1;
              if (next >= steps.length) setPracticeFrame(2);
              return next;
            });
          }}
        >
          {atPractice ? "Try it" : "Next"}
        </button>
      </div>

      <p className="mt-3 text-base text-ink/75" aria-live="polite">
        {tip}
      </p>

      {device === "android" ? (
        <p className="mt-2 text-base text-ink/75">
          Other keyboards use different menus.{" "}
          <a href={GBOARD_HELP_URL} className="inline-flex min-h-12 items-center font-medium text-coral-ink underline" target="_blank" rel="noreferrer">
            Google’s Gboard directions
          </a>
          . Samsung Keyboard: Settings, General management, Samsung Keyboard settings, Languages and types.
        </p>
      ) : null}

      <button
        type="button"
        className="teacher-btn-secondary mt-3 min-h-12 w-full"
        onClick={() => setShowVideo(true)}
      >
        Watch both
      </button>
      {showVideo ? (
        <video
          ref={videoRef}
          className="mt-3 aspect-[9/16] w-full rounded-2xl bg-ink object-contain"
          controls
          playsInline
          preload="none"
          src={KEYBOARD_VIDEO_SRC}
        >
          Keyboard setup video
        </video>
      ) : null}

      <details className="mt-4">
        <summary className="min-h-12 cursor-pointer text-base font-medium text-ink">Read all steps</summary>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-base text-ink/75">
          {steps.map((item) => (
            <li key={item.title}>
              {item.title}. {item.detail}
            </li>
          ))}
          <li>Use Telex to type awn → ăn.</li>
        </ol>
      </details>

      <details className="mt-2">
        <summary className="min-h-12 cursor-pointer text-base font-medium text-ink">Telex keyboard tips</summary>
        <p className="mt-2 text-base text-ink/75">
          Try aw → ă, aa → â, dd → đ, ee → ê, oo → ô, ow → ơ, uw → ư.
        </p>
        <p className="mt-2 text-base text-ink/75">
          Use the last key to change the tone. Try ma, mas → má, maf → mà, mar → mả, max → mã, maj → mạ.
        </p>
        <p className="mt-2 text-base text-ink/75">Try chaof → chào for “hello”.</p>
      </details>

      {atPractice ? (
        <form
          className="ami-card mt-4 px-4 py-4"
          onSubmit={(event) => {
            event.preventDefault();
            checkAn();
          }}
        >
          <label htmlFor="keyboard-practice" className="text-base font-medium text-ink">
            Try typing ăn · to eat
          </label>
          <input
            id="keyboard-practice"
            lang="vi"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={word}
            onChange={(event) => {
              setWord(event.target.value);
              setMessage("");
            }}
            onFocus={() => setPlaying(false)}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={(event) => {
              composing.current = false;
              setWord(event.currentTarget.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.nativeEvent.isComposing || composing.current)) {
                event.preventDefault();
              }
            }}
            placeholder="Type here"
            className="mt-2 min-h-12 w-full rounded-2xl border border-rule bg-paper px-4 py-3 text-[22px] text-ink"
          />
          <ViDiacriticHelper onInsert={(ch) => setWord((value) => value + ch)} />
          <button type="submit" className="teacher-btn-primary mt-3 min-h-12 w-full">
            Check word
          </button>
          <p className="mt-3 text-base font-medium text-ink" role="status">
            {message}
          </p>
          {passed ? (
            <div className="mt-3 space-y-2">
              <button type="button" className="teacher-btn-secondary min-h-12 w-full" onClick={() => {
                setWord("");
                setMessage("");
                setPassed(false);
              }}>
                Try again
              </button>
              <button type="button" className="teacher-btn-primary min-h-12 w-full" onClick={closeGuide}>
                Continue learning
              </button>
              <label htmlFor="keyboard-chao" className="mt-3 block text-base text-ink">
                Optional: type chào
              </label>
              <input
                id="keyboard-chao"
                lang="vi"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={chao}
                onChange={(event) => setChao(event.target.value)}
                onCompositionStart={() => {
                  composing.current = true;
                }}
                onCompositionEnd={(event) => {
                  composing.current = false;
                  setChao(event.currentTarget.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.nativeEvent.isComposing || composing.current)) {
                    event.preventDefault();
                  }
                }}
                className="min-h-12 w-full rounded-2xl border border-rule bg-paper px-4 py-3 text-[22px] text-ink"
              />
              <button
                type="button"
                className="teacher-btn-secondary min-h-12 w-full"
                onClick={() => setChaoMessage(gradeChaoPractice(chao).message)}
              >
                Check chào
              </button>
              {chaoMessage ? <p className="text-base text-ink" role="status">{chaoMessage}</p> : null}
            </div>
          ) : message ? (
            <button
              type="button"
              className="teacher-btn-secondary mt-3 min-h-12 w-full"
              onClick={() => {
                setWord("");
                setMessage("");
              }}
            >
              Try again
            </button>
          ) : null}
        </form>
      ) : null}

      <button type="button" className="teacher-btn-secondary mt-4 min-h-12 w-full" onClick={closeGuide}>
        Skip for now
      </button>
      <p className="mt-3 text-sm text-ink/75">
        This guide does not change phone settings. Practice stays on this device and is not scored.
      </p>
      <Link href="/keyboard/telex" className="mt-2 inline-flex min-h-12 items-center text-base text-coral-ink underline">
        More Telex practice
      </Link>
    </div>
  );
}
