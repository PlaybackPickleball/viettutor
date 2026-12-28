"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LessonHeader } from "@/components/lesson/LessonHeader";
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
        <p className="mt-10">Unknown group.</p>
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
      <div className="studio-shell animate-riseIn">
        <LessonHeader backHref="/alphabet" backLabel="Alphabet" title="Practice saved" />
        <p className="mt-2 text-ink/75">You practiced the names and sounds of {group.titleEn}.</p>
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
        <p className="mt-10">No practice for this group.</p>
      </div>
    );
  }

  return (
    <div className="studio-shell animate-riseIn overflow-x-clip">
      <LessonHeader
        backHref="/alphabet"
        backLabel="Alphabet"
        title="Name or sound?"
        titleVi={group.titleEn}
        step={index + 1}
        total={questions.length}
        unit="Question"
      />

      <section
        className="ami-card mt-5 px-4 py-5"
        data-question-id={question.id}
        data-kind={question.kind}
        data-correct={question.correctId ?? ""}
        data-answer={question.answerText ?? ""}
      >
        <p className="text-ink">{question.promptEn}</p>
        <button type="button" className="teacher-btn-primary mt-4" onClick={() => void hear(question)}>
          Play
        </button>

        {question.kind === "type" ? (
          <form
            className="mt-4"
            onSubmit={(event) => {
              event.preventDefault();
              const ok =
                typed.trim().toLocaleLowerCase("vi") === (question.answerText ?? "").toLocaleLowerCase("vi");
              if (ok) {
                setSolved(true);
                setFeedback("Yes — that is the whole word.");
              } else {
                void onWrong(question);
              }
            }}
          >
            <label className="text-sm text-ink/75" htmlFor="name-sound-type">
              Type the word
            </label>
            <input
              id="name-sound-type"
              className="mt-2 w-full rounded-xl border border-rule bg-paper px-3 py-3 text-lg"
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
              className="mt-3 w-full text-sm text-ink/75 underline"
              onClick={() => {
                setSolved(true);
                setFeedback("You repeated the word. Speaking isn’t scored.");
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
          <p className="mt-4 text-sm text-ink/75" role="status">
            {feedback}
          </p>
        ) : null}
        {solved ? (
          <button type="button" className="teacher-btn-primary mt-4 w-full" onClick={finishQuestion}>
            Next
          </button>
        ) : null}
      </section>

      <Link href="/alphabet" className="text-link mt-4 w-full justify-center">
        Skip this optional practice
      </Link>
    </div>
  );
}
