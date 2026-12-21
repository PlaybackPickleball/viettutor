"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import {
  browserStore,
  hasVietnameseProgress,
  resolveCourseEntry,
  setActiveCourse,
  type ExperienceId,
} from "@/lib/experience/store";
import {
  isViOnboardingComplete,
  markViOnboardingSkippedForReturner,
} from "@/lib/viOnboarding";
import { WelcomeScreen } from "./WelcomeScreen";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";
import { keyboardSetupSettled } from "@/lib/keyboard/store";

type Mode = "loading" | "welcome" | "vi" | "error";

export function HomeSwitch() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("loading");
  const [errorHint, setErrorHint] = useState<string | null>(null);

  const openVietnamese = useCallback(() => {
    const store = browserStore();
    setActiveCourse(store, "en_to_vi");
    if (!isViOnboardingComplete()) {
      if (hasVietnameseProgress(store)) {
        markViOnboardingSkippedForReturner();
        setMode("vi");
        return;
      }
      router.replace(keyboardSetupSettled() ? "/onboarding" : "/keyboard?next=/onboarding");
      return;
    }
    setMode("vi");
  }, [router]);

  const resolve = useCallback(() => {
    setErrorHint(null);
    setMode("loading");
    try {
      const store = browserStore();
      const { record, needsExplicitChoice } = resolveCourseEntry(store);
      if (!record || needsExplicitChoice) {
        setMode("welcome");
        return;
      }
      if (ENGLISH_COURSE_ENABLED && record.active === "vi_to_en") {
        router.replace("/en");
        return;
      }
      if (!isViOnboardingComplete()) {
        if (hasVietnameseProgress(store)) {
          markViOnboardingSkippedForReturner();
          setMode("vi");
          return;
        }
        router.replace(keyboardSetupSettled() ? "/onboarding" : "/keyboard?next=/onboarding");
        return;
      }
      setMode("vi");
    } catch {
      setErrorHint("Couldn’t open your place on this device. Progress is still saved.");
      setMode("error");
    }
  }, [router]);

  useEffect(() => {
    resolve();
  }, [resolve]);

  if (mode === "loading") {
    return (
      <div className="studio-shell" role="status" aria-live="polite">
        <p className="text-ink/70">Opening your place…</p>
      </div>
    );
  }

  if (mode === "error") {
    return (
      <div className="studio-shell scene-wash">
        <p className="text-ink/70">{errorHint}</p>
        <button type="button" className="teacher-btn-primary mt-4 w-full" onClick={resolve}>
          Retry
        </button>
        <button
          type="button"
          className="teacher-btn-secondary mt-3 w-full"
          onClick={() => setMode("welcome")}
        >
          Choose a course
        </button>
      </div>
    );
  }

  if (mode === "welcome") {
    return (
      <WelcomeScreen
        onSelect={(id: ExperienceId) => {
          try {
            const store = browserStore();
            setActiveCourse(store, id);
            if (id === "en_to_vi") {
              // Set active course before destination — stay on Home without picker loop.
              openVietnamese();
              return;
            }
            // English home already supports trial without questionnaire.
            router.push("/en");
          } catch {
            setErrorHint("Couldn’t save your course choice. Try again.");
            setMode("error");
          }
        }}
      />
    );
  }

  return <DashboardClient />;
}
