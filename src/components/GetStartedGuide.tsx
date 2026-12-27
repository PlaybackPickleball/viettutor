"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "ami-lingua.get-started.v1";
const OPEN_EVENT = "ami-lingua:open-guide";

export function openGetStartedGuide() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const TIPS = [
  { name: "Home", text: "continues your lesson at the step where you stopped." },
  {
    name: "Learn",
    text: "is your roadmap: the alphabet (29 letters in 7 groups), tones, spelling aloud, words, then sentences. Family Inbox is there too.",
  },
  { name: "Practice", text: "has your daily review, saved words, and short drills. You can also scan Vietnamese text." },
  { name: "Translate", text: "turns a phrase into Vietnamese or English." },
  { name: "Karaoke", text: "plays songs with the words. Tap a word to see what it means." },
];

/** First-run guide. The ? button in the header opens it again. */
export function GetStartedGuide() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const suppressed =
    path.startsWith("/en") ||
    path.startsWith("/welcome") ||
    path.startsWith("/settings") ||
    path.startsWith("/keyboard") ||
    path.startsWith("/onboarding");
  const onTabRoot = ["/learn", "/practice", "/translate", "/sing"].includes(path);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  useEffect(() => {
    // Lessons stay uninterrupted. Home explains itself on a first visit.
    if (!onTabRoot) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) !== "1") setOpen(true);
    } catch {
      /* Without storage the guide would reopen on every screen. */
    }
  }, [onTabRoot]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function dismiss() {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* The guide just shows again next time. */
    }
    setOpen(false);
  }

  if (!open || suppressed) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="get-started-title"
      onClick={dismiss}
    >
      <div
        className="ami-card max-h-[85dvh] w-full max-w-md overflow-y-auto px-5 py-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="get-started-title" className="font-display text-2xl text-ink">
          How ẤMi Viet works
        </h2>
        <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink/80">
          {TIPS.map((tip) => (
            <li key={tip.name}>
              <span className="font-semibold text-ink">{tip.name}</span> {tip.text}
            </li>
          ))}
          <li>
            Your profile and settings are behind the round button at the top right. Your progress is saved on this
            device.
          </li>
        </ul>
        <div className="mt-5 flex flex-col gap-2">
          <button ref={closeRef} type="button" className="teacher-btn-primary w-full" onClick={dismiss}>
            Got it
          </button>
          <Link href="/keyboard" className="teacher-btn-secondary w-full text-center" onClick={dismiss}>
            Set up Vietnamese typing
          </Link>
        </div>
      </div>
    </div>
  );
}
