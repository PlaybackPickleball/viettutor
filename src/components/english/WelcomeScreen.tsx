"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { HeroArt } from "@/components/ui/HeroArt";
import { Icon, type IconName } from "@/components/ui/Icon";
import {
  browserStore,
  hasVietnameseProgress,
  setActiveCourse,
  type ExperienceId,
} from "@/lib/experience/store";
import {
  isViOnboardingComplete,
  markViOnboardingSkippedForReturner,
  saveViStart,
  type ViStart,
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
      setError("We couldn’t save your choice. Your progress is safe. Try again.");
      setPending(null);
    }
  }

  function begin(start: ViStart) {
    try {
      saveViStart(start);
    } catch {
      setError("We couldn’t save your choice. Your progress is safe. Try again.");
      return;
    }
    choose("en_to_vi");
  }

  return (
    <div className="studio-shell relative overflow-hidden">
      <main className="flex flex-1 flex-col pb-6">
        <div className="top-bar">
          <BrandMark href="" />
        </div>
        <HeroArt scene="passport" size="big" className="mt-4" />

        <h1 className="mt-5 font-display text-2xl text-ink">Vietnamese, your way.</h1>
        <p className="mt-1 text-ink/75">
          {ENGLISH_COURSE_ENABLED
            ? "Southern Vietnamese you can hear, say, and write — or English for Vietnamese speakers."
            : "Learn to read, write and talk with the people you love."}
        </p>
        {ENGLISH_COURSE_ENABLED ? (
          <p className="mt-3 text-sm text-ink/75 animate-riseIn [animation-delay:140ms]" lang="vi">
            Chọn một đường. Đổi sau không xóa tiến độ.
          </p>
        ) : null}

        {returningVi ? null : <h2 className="mt-6 font-display text-lg text-ink">Where are you starting?</h2>}
        <div
          className={`${returningVi ? "mt-6" : "mt-3"} flex flex-col gap-3`}
          role="group"
          aria-label="Choose a learning path"
        >
          {returningVi ? null : (
            <>
              <StartCard
                title="I’m new to Vietnamese"
                detail="Start with sounds and letters."
                action="Start with Alphabet"
                icon="learn"
                primary
                disabled={pending !== null}
                onStart={() => begin("alphabet")}
              />
              <StartCard
                title="I already understand some"
                detail="Practice reading and replying to family."
                action="Start Family Inbox"
                icon="mail"
                disabled={pending !== null}
                onStart={() => begin("family_inbox")}
              />
            </>
          )}
          {returningVi ? (
            <button
              type="button"
              className="teacher-btn-primary w-full justify-between px-5 py-4 text-left"
              disabled={pending !== null}
              onClick={() => choose("en_to_vi")}
            >
              <span className="flex flex-col items-start gap-0.5">
                <span className="text-lg leading-none">Continue Vietnamese</span>
                <span className="text-sm font-normal text-white">Pick up where you left off</span>
              </span>
              <Icon name="right" size={20} />
            </button>
          ) : null}

          {ENGLISH_COURSE_ENABLED ? (
            <button
              type="button"
              className="teacher-btn-secondary w-full justify-between px-5 py-4 text-left"
              disabled={pending !== null}
              onClick={() => choose("vi_to_en")}
            >
              <span className="flex flex-col items-start gap-0.5">
                <span className="text-lg leading-none text-ink" lang="vi">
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
            <span
              className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-soft ring-1 ring-rule"
              aria-hidden
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="2.5" y="6" width="19" height="12" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
                <path
                  d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7.5 14h9"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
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

function StartCard({
  title,
  detail,
  action,
  icon,
  primary,
  disabled,
  onStart,
}: {
  title: string;
  detail: string;
  action: string;
  icon: IconName;
  primary?: boolean;
  disabled: boolean;
  onStart: () => void;
}) {
  return (
    <section className={`ami-card px-4 py-4 ${primary ? "!border-coral/25" : ""}`}>
      <h3 className="font-display text-base text-ink">{title}</h3>
      <p className="mt-0.5 text-sm text-ink/75">{detail}</p>
      <button
        type="button"
        className={`${primary ? "teacher-btn-primary" : "teacher-btn-secondary"} mt-3 w-full`}
        disabled={disabled}
        onClick={onStart}
      >
        <Icon name={icon} size={20} />
        {action}
      </button>
    </section>
  );
}
