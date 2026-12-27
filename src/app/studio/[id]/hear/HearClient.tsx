"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CelebrateBanner } from "@/components/CelebrateBanner";
import { GraphemeHero } from "@/components/GraphemeHero";
import { ListenControls } from "@/components/ListenControls";
import { StudioChrome } from "@/components/StudioChrome";
import { alphabetNativePathForLetter } from "@/lib/alphabetAudio";
import type { LetterLesson } from "@/lib/letters";
import { praiseForStep } from "@/lib/motivation";
import { loadProgress, markHeard } from "@/lib/progress";

export function HearClient({ letter }: { letter: LetterLesson }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [justEarned, setJustEarned] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const p = loadProgress();
    if (p.letters[letter.id]?.heard) setReady(true);
  }, [letter.id]);

  function onListened() {
    const before = loadProgress().letters[letter.id]?.heard;
    markHeard(loadProgress(), letter.id);
    setReady(true);
    setTick((t) => t + 1);
    if (!before) setJustEarned(true);
  }

  return (
    <StudioChrome
      letterId={letter.id}
      grapheme={letter.grapheme}
      step="hear"
      caption="Listen first. You’ll say it next."
      progressTick={tick}
    >
      {justEarned ? <CelebrateBanner message={praiseForStep("hear", letter.order)} /> : null}
      <GraphemeHero grapheme={letter.grapheme} hint={`${letter.soundHint} · ${letter.ipa}`} />
      <ListenControls
        text={letter.listenText}
        phoneticHint={letter.phoneticHint}
        nativePath={alphabetNativePathForLetter(letter.id)}
        onListened={onListened}
        onContinueWithoutAudio={() => router.push(`/studio/${letter.id}/say`)}
      />
      <div className="mt-auto pt-10">
        <Link
          href={`/studio/${letter.id}/say`}
          className={`teacher-btn-primary w-full ${ready ? "" : "pointer-events-none opacity-40"}`}
          aria-disabled={!ready}
        >
          Next: Say it
        </Link>
        {!ready ? <p className="mt-3 text-center text-sm text-ink/75">Listen once to continue.</p> : null}
      </div>
    </StudioChrome>
  );
}
