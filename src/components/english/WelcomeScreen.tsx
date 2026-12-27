"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import {
  browserStore,
  hasVietnameseProgress,
  setActiveCourse,
  type ExperienceId,
} from "@/lib/experience/store";
import {
  isViOnboardingComplete,
  markViOnboardingSkippedForReturner,
} from "@/lib/viOnboarding";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";

export function WelcomeScreen({ onSelect }: { onSelect?: (id: ExperienceId) => void }) {
  const router = useRouter();
  const [returningVi, setReturningVi] = useState(false);
  const [pending, setPending] = useState<ExperienceId | null>(null);
  const [lastChoice, setLastChoice] = useState<ExperienceId | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setReturningVi(hasVietnameseProgress(browserStore()) || isViOnboardingComplete());
    } catch {
      setReturningVi(false);
    }
  }, []);

  function choose(id: ExperienceId) {
    setError(null);
    setLastChoice(id);
    setPending(id);
    try {
      const store = browserStore();
      // Always set active course before navigating — avoids picker loops on `/`.
      setActiveCourse(store, id);
      if (onSelect) {
        onSelect(id);
        setPending(null);
        return;
      }
      if (id === "en_to_vi") {
        if (returningVi) {
          if (!isViOnboardingComplete()) markViOnboardingSkippedForReturner();
          router.push("/");
          setPending(null);
          return;
        }
        router.push("/onboarding");
        setPending(null);
        return;
      }
      // English trial — questionnaire optional; home already offers skip/start.
      router.push("/en");
      setPending(null);
    } catch {
      setError("Couldn’t save your choice. Progress on this device is safe — retry.");
      setPending(null);
    }
  }

  return (
    <div className="studio-shell scene-wash relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-10 h-56 w-56 animate-welcomeGlow rounded-full bg-coral/15 blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-20 top-40 h-64 w-64 animate-welcomeGlowSlow rounded-full bg-[rgba(90,140,120,0.16)] blur-2xl"
      />

      <main className="relative z-[1] flex flex-1 flex-col justify-center pb-10 pt-8">
        <div className="animate-riseIn">
          <BrandMark href="" size="lg" />
        </div>

        <p className="mt-8 max-w-sm font-display text-2xl leading-snug text-ink/80 animate-riseIn [animation-delay:80ms] sm:text-3xl">
          {ENGLISH_COURSE_ENABLED
            ? "Southern Vietnamese you can hear, say, and write — or English for Vietnamese speakers."
            : "Southern Vietnamese you can hear, say, and write."}
        </p>
        {ENGLISH_COURSE_ENABLED ? (
          <p
            className="mt-3 text-sm text-ink/75 animate-riseIn [animation-delay:140ms]"
            lang="vi"
          >
            Chọn một đường. Đổi sau không xóa tiến độ.
          </p>
        ) : null}

        <div
          className="mt-10 flex flex-col gap-3 animate-riseIn [animation-delay:200ms]"
          role="group"
          aria-label="Choose a learning path"
        >
          <button
            type="button"
            className="teacher-btn-primary w-full justify-between px-5 py-4 text-left"
            disabled={pending !== null}
            onClick={() => choose("en_to_vi")}
          >
            <span className="flex flex-col items-start gap-0.5">
              <span className="font-display text-xl leading-none">
                {returningVi ? "Continue Vietnamese" : "Learn Vietnamese"}
              </span>
              <span className="text-sm font-normal text-paper/85">
                {returningVi
                  ? "Back to your Vietnamese dashboard"
                  : "For English speakers · first playable lesson after a short setup"}
              </span>
            </span>
            <span aria-hidden className="text-lg opacity-80">
              {pending === "en_to_vi" ? "…" : "→"}
            </span>
          </button>
          {returningVi ? (
            <p className="px-1 text-xs text-ink/75">
              Progress on this device — skip setup and jump back in.
            </p>
          ) : null}

          {ENGLISH_COURSE_ENABLED ? (
            <button
              type="button"
              className="teacher-btn-secondary w-full justify-between px-5 py-4 text-left"
              disabled={pending !== null}
              onClick={() => choose("vi_to_en")}
            >
              <span className="flex flex-col items-start gap-0.5">
                <span className="font-display text-xl leading-none text-ink" lang="vi">
                  Học tiếng Anh
                </span>
                <span className="text-sm font-normal text-ink/75">
                  Dành cho người Việt · thử học ngay, không bắt buộc khảo sát
                </span>
              </span>
              <span aria-hidden className="text-lg text-ink/75">
                {pending === "vi_to_en" ? "…" : "→"}
              </span>
            </button>
          ) : null}
          <Link
            href="/keyboard?from=/welcome"
            data-keyboard-guide-entry=""
            className="mt-1 flex min-h-12 items-center gap-3 rounded-2xl px-2 text-left text-ink"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-soft ring-1 ring-[#e8d9c8]" aria-hidden>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="2.5" y="6" width="19" height="12" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
                <path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7.5 14h9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </span>
            <span>
              <span className="block text-base font-medium">Set up Vietnamese typing</span>
              <span className="mt-0.5 block text-sm text-ink/75">
                Learn how to type ă, đ and tone marks on your phone.
              </span>
            </span>
          </Link>
        </div>

        {error ? (
          <div className="mt-6 space-y-2">
            <p className="text-sm text-coral-ink" role="alert">
              {error}
            </p>
            <button
              type="button"
              className="teacher-btn-secondary w-full"
              onClick={() => {
                setError(null);
                if (lastChoice) choose(lastChoice);
              }}
            >
              Retry
            </button>
          </div>
        ) : null}
      </main>
    </div>
  );
}
