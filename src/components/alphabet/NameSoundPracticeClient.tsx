"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import { getAlphabetGroup } from "@/lib/alphabetFoundations/groups";
import {
  nameSoundPracticeForGroup,
  type AlphabetCue,
  type NameSoundQuestion,
} from "@/lib/alphabetFoundations/letterSounds";
import { markNameSoundPracticeComplete } from "@/lib/alphabetFoundations/nameSoundProgress";
import { browserStore } from "@/lib/experience/store";

async function playCue(cue: AlphabetCue) {
  await speakVietnamese(cue.text, {
    nativePath: cue.nativePath ?? undefined,
    preferNative: Boolean(cue.nativePath),
  });
}

export function NameSoundPracticeClient({ groupId }: { groupId: string }) {
  const group = getAlphabetGroup(groupId);
  const questions = useMemo(() => nameSoundPracticeForGroup(groupId), [groupId]);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [typed, setTyped] = useState("");
  const [done, setDone] = useState(false);
  const question: NameSoundQuestion | undefined = questions[index];

  if (!group) {
    return (
      <div className="studio-shell">
        <p>Unknown group.</p>
      </div>
    );
  }

  async function replay(current: NameSoundQuestion) {
    stopSpeaking();
    if (current.sequence?.length) {
      for (const cue of current.sequence) await playCue(cue);
      return;
    }
    await playCue(current.cue);
  }

  async function hear(current: NameSoundQuestion) {
    setFeedback(null);
    try {
      await replay(current);
    } catch {
      setFeedback("The sound could not be played. Use Play to try again.");
    }
  }

  function finishQuestion() {
    setSolved(false);
    setFeedback(null);
    setTyped("");
    if (index + 1 >= questions.length) {
      markNameSoundPracticeComplete(browserStore(), groupId);
      setDone(true);
      return;
    }
    setIndex((n) => n + 1);
  }

  async function onWrong(current: NameSoundQuestion) {
    setFeedback(current.explainEn);
    try {
      await replay(current);
    } catch {
      setFeedback(`${current.explainEn} The sound could not be replayed.`);
    }
  }

  if (done) {
    return (
      <div className="studio-shell scene-wash animate-riseIn">
        <BrandMark href="/alphabet" />
        <h1 className="mt-4 font-display text-3xl text-ink">Practice saved</h1>
        <p className="mt-2 text-ink/65">Optional name and sound practice for {group.titleEn} is done.</p>
        <Link href="/danh-van" className="teacher-btn-primary mt-6 w-full text-center">
          Ready to blend? Start Đánh Vần
        </Link>
        <Link href="/alphabet" className="teacher-btn-secondary mt-3 w-full text-center">
          Back to Alphabet
        </Link>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="studio-shell">
        <p>No practice for this group.</p>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn overflow-x-hidden">
      <BrandMark href="/alphabet" />
      <p className="quiet-label mt-4">Optional · {group.titleEn}</p>
      <h1 className="mt-1 font-display text-3xl text-ink">Name or sound?</h1>
      <p className="mt-2 text-sm text-ink/60">
        {index + 1} of {questions.length}
      </p>

      <section
        className="ami-card mt-5 px-4 py-5"
        data-question-id={question.id}
        data-kind={question.kind}
        data-correct={question.correctId ?? ""}
        data-answer={question.answerText ?? ""}
      >
        <p className="text-ink">{question.promptEn}</p>
        <button
          type="button"
          className="teacher-btn-primary mt-4"
          onClick={() => void hear(question)}
        >
          Play
        </button>

        {question.kind === "type" ? (
          <form
            className="mt-4"
            onSubmit={(event) => {
              event.preventDefault();
              const ok =
                typed.trim().toLocaleLowerCase("vi") ===
                (question.answerText ?? "").toLocaleLowerCase("vi");
              if (ok) {
                setSolved(true);
                setFeedback("Yes — that is the whole word.");
              } else {
                void onWrong(question);
              }
            }}
          >
            <label className="text-sm text-ink/60" htmlFor="name-sound-type">
              Type the word
            </label>
            <input
              id="name-sound-type"
              className="mt-2 w-full rounded-xl border border-[#e8d9c8] bg-paper px-3 py-3 text-lg"
              lang="vi"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoCapitalize="off"
              autoCorrect="off"
            />
            <button type="submit" className="teacher-btn-secondary mt-3 w-full">
              Check
            </button>
            <button
              type="button"
              className="mt-3 w-full text-sm text-ink/60 underline"
              onClick={() => {
                setSolved(true);
                setFeedback("You repeated the word. This check does not score pronunciation.");
              }}
            >
              I repeated it
            </button>
          </form>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {question.choices?.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className="rounded-2xl bg-soft px-3 py-4 font-display text-2xl text-ink"
                lang="vi"
                disabled={solved}
                onClick={() => {
                  if (choice.id === question.correctId) {
                    setSolved(true);
                    setFeedback("Yes.");
                  } else {
                    void onWrong(question);
                  }
                }}
              >
                {choice.label}
              </button>
            ))}
          </div>
        )}

        {feedback ? (
          <p className="mt-4 text-sm text-ink/70" role="status">
            {feedback}
          </p>
        ) : null}
        {solved ? (
          <button type="button" className="teacher-btn-primary mt-4 w-full" onClick={finishQuestion}>
            Next
          </button>
        ) : null}
      </section>

      <Link href="/alphabet" className="mt-6 block text-center text-sm text-ink/55 underline">
        Skip this optional practice
      </Link>
    </div>
  );
}
