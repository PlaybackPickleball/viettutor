"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { continueHref, loadProgress } from "@/lib/progress";
import { continuePathHref, loadPathProgress, skillsDueForReview } from "@/lib/phonics/learningPath";
import { markJourneyLessonComplete } from "@/lib/journey";

export function PracticeHubClient() {
  const [speakHref, setSpeakHref] = useState("/studio/a/say");
  const [writeHref, setWriteHref] = useState("/hear-write");
  const [pathHref, setPathHref] = useState("/danh-van");
  const [due, setDue] = useState(0);

  useEffect(() => {
    const alphabet = loadProgress();
    const path = loadPathProgress();
    const letter = alphabet.currentLetterId || "a";
    setSpeakHref(`/studio/${letter}/say`);
    setWriteHref("/hear-write");
    setPathHref(continuePathHref(path));
    setDue(skillsDueForReview(path, 8).length);
  }, []);

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <header className="mb-6">
        <BrandMark />
        <p className="quiet-label mt-3">Standalone drills</p>
        <h1 className="mt-1 font-display text-3xl text-ink">Practice</h1>
        <p className="mt-1 text-ink/75">
          Learning order: letters, tones, spelling, typing, then words. Local compare only, no invented
          scores.
        </p>
      </header>

      <ul className="space-y-3">
        <PracticeLink
          href={continueHref(loadProgress())}
          title="Alphabet studio"
          blurb="Classic Hear · Say · Write · Link for letters."
        />
        <PracticeLink
          href={speakHref}
          title="Speak"
          blurb="Studio Say with local compare by ear."
        />
        <PracticeLink
          href="/dau-thanh"
          title="Dấu Thanh · Tones"
          blurb="Six tones before Đánh Vần — listen, trace marks, quiz ≥80%."
        />
        <PracticeLink
          href={pathHref}
          title="Đánh Vần · Build syllables"
          blurb="Continue Hear → Recognize → Say → Recall on the Foundations path."
        />
        <PracticeLink
          href="/danh-van/review"
          title="Daily Review"
          blurb={
            due > 0
              ? `${due} skills due for spaced revisit.`
              : "Nothing due — practice is clear until skills resurface."
          }
        />
        <PracticeLink
          href="/keyboard/telex"
          title="Learn Vietnamese Typing"
          blurb="Set up Telex and practice Vietnamese letters, tones, and words."
        />
        <PracticeLink
          href={writeHref}
          title="Hear & Write"
          blurb="Dictation recall — type what you hear (optional handwriting practice)."
          onOpen={() => markJourneyLessonComplete("u1-l06")}
        />
        <PracticeLink
          href="/vocab/pack"
          title="First 100 words"
          blurb="Illustrated flashcards · 5–7 new + review · local Say."
        />
        <PracticeLink
          href="/translate"
          title="Quick Translate"
          blurb="Vietnamese ↔ English · type, paste, or speak."
        />
        <PracticeLink href="/scan" title="Photograph Vietnamese" blurb="Scan and read in context." />
        <PracticeLink
          href="/practice/handwriting"
          title="Handwriting practice"
          blurb="Optional Mali letter tracing — shape practice, not scored."
        />
      </ul>

      <p className="mt-8 text-center text-sm text-ink/75">
        Guided course lives on{" "}
        <Link href="/learn" className="font-medium text-coral-ink underline-offset-2 hover:underline">
          Learn
        </Link>
        .
      </p>
    </div>
  );
}

function PracticeLink({
  href,
  title,
  blurb,
  onOpen,
}: {
  href: string;
  title: string;
  blurb: string;
  onOpen?: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onOpen}
        className="ami-card flex items-center justify-between gap-3 px-4 py-4 transition hover:bg-paper"
      >
        <div>
          <p className="font-display text-lg text-ink">{title}</p>
          <p className="mt-0.5 text-sm text-ink/75">{blurb}</p>
        </div>
        <span className="text-coral-ink" aria-hidden>
          →
        </span>
      </Link>
    </li>
  );
}
