"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { TopBar } from "@/components/nav/TopBar";
import { DEMO_READING_TEXT } from "@/lib/services/ocrService";
import { loadActiveLesson, saveReadingLesson, type ReadingLessonDraft } from "@/lib/vocab/store";

function seedDemoLesson(): ReadingLessonDraft {
  const lesson: ReadingLessonDraft = {
    id: `lesson-demo-${Date.now()}`,
    imageName: "demo",
    rawOcr: DEMO_READING_TEXT,
    correctedText: DEMO_READING_TEXT,
    createdAt: new Date().toISOString(),
    provider: "demo",
    translation: "I want to drink coconut water.",
    aiSegments: [
      { text: "Tôi", meaningEn: "I" },
      { text: "muốn", meaningEn: "want" },
      { text: "uống", meaningEn: "drink" },
      { text: "nước dừa", meaningEn: "coconut water", note: "Southern everyday drink order" },
    ],
  };
  saveReadingLesson(lesson);
  return lesson;
}

export function ReviewClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [lesson, setLesson] = useState<ReadingLessonDraft | null>(null);
  const [text, setText] = useState("");

  useEffect(() => {
    const wantDemo = searchParams.get("demo") === "1";
    let active = loadActiveLesson();
    if (wantDemo) {
      active = seedDemoLesson();
      // Drop ?demo=1 so refresh / back doesn't keep re-seeding over a real scan
      router.replace("/scan/review");
    }
    if (!active) {
      router.replace("/scan");
      return;
    }
    setLesson(active);
    setText(active.correctedText);
  }, [router, searchParams]);

  function continueReading() {
    if (!lesson) return;
    const next = { ...lesson, correctedText: text.trim() || lesson.rawOcr };
    saveReadingLesson(next);
    router.push("/scan/read");
  }

  if (!lesson) {
    return (
      <div className="studio-shell">
        <p className="mt-10 text-ink/75">Loading…</p>
      </div>
    );
  }

  return (
    <div className="studio-shell animate-riseIn">
      <TopBar backHref="/scan" backLabel="Scan" title="Fix the text" />
      <p className="mt-4 text-ink/75">Fix any wrong letters or missing accents before you study it.</p>

      <label className="quiet-label mt-6 block" htmlFor="ocr-text">
        Vietnamese text
      </label>
      <textarea
        id="ocr-text"
        className="field mt-2 min-h-40 resize-y text-lg leading-relaxed"
        lang="vi"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      {lesson.translation ? (
        <div className="ami-card mt-4 px-4 py-3">
          <p className="quiet-label">English</p>
          <p className="mt-1 text-lg text-ink/75">{lesson.translation}</p>
        </div>
      ) : null}

      <button type="button" className="teacher-btn-primary mt-6 w-full" onClick={continueReading}>
        Continue
      </button>
      <Link href="/scan" className="teacher-btn-secondary mt-3 w-full text-center">
        Scan again
      </Link>
    </div>
  );
}
