"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CelebrateBanner } from "@/components/CelebrateBanner";
import { SoundObjectScene } from "@/components/SoundObjectScene";
import { StudioChrome } from "@/components/StudioChrome";
import { getLevel, getNextLetter, type LetterLesson } from "@/lib/letters";
import { praiseForLetterDone, praiseForStep } from "@/lib/motivation";
import {
  isLetterComplete,
  isLevelComplete,
  isLevelUnlocked,
  loadProgress,
  markObjectSeen,
} from "@/lib/progress";

export function ObjectClient({ letter }: { letter: LetterLesson }) {
  const next = getNextLetter(letter.id);
  const [justLinked, setJustLinked] = useState(false);
  const [letterDone, setLetterDone] = useState(false);
  const [levelJustDone, setLevelJustDone] = useState(false);
  const [tick, setTick] = useState(0);
  const [nextUnlocked, setNextUnlocked] = useState(true);

  useEffect(() => {
    const before = loadProgress().letters[letter.id]?.objectSeen;
    const nextState = markObjectSeen(loadProgress(), letter.id);
    setTick((t) => t + 1);
    if (!before) setJustLinked(true);
    if (isLetterComplete(nextState.letters[letter.id])) setLetterDone(true);
    setLevelJustDone(isLevelComplete(nextState, letter.levelId));
    if (next) setNextUnlocked(isLevelUnlocked(nextState, next.levelId));
  }, [letter.id, letter.levelId, next]);

  const thisLevel = getLevel(letter.levelId);

  return (
    <StudioChrome
      letterId={letter.id}
      grapheme={letter.grapheme}
      step="object"
      caption="Connect the sound to a picture."
      progressTick={tick}
    >
      {levelJustDone && letterDone ? (
        <CelebrateBanner
          variant="letter"
          message={`Level ${letter.levelId} complete${thisLevel ? `: ${thisLevel.title}` : ""}. The next set is open.`}
        />
      ) : letterDone ? (
        <CelebrateBanner variant="letter" message={praiseForLetterDone(letter.order)} />
      ) : justLinked ? (
        <CelebrateBanner message={praiseForStep("object", letter.order)} />
      ) : null}

      <SoundObjectScene letter={letter} />

      <div className="mt-auto flex flex-col gap-3 pt-10">
        {next && nextUnlocked ? (
          <Link href={`/studio/${next.id}/hear`} className="teacher-btn-primary w-full text-center">
            Next sound · <span lang="vi">{next.grapheme}</span>
          </Link>
        ) : next && !nextUnlocked ? (
          <Link href="/practice" className="teacher-btn-primary w-full text-center">
            Done for now
          </Link>
        ) : (
          <Link href="/practice" className="teacher-btn-primary w-full text-center">
            All letters done
          </Link>
        )}
      </div>
    </StudioChrome>
  );
}
