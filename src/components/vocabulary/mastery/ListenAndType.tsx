"use client";

import { useId, useState } from "react";
import { ListenControls } from "@/components/ListenControls";
import { playAnswerCue } from "@/lib/sfx";
import { vocabNativePathForWord, type PackWord } from "@/lib/vocabulary";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { gradeTypedVi } from "@/lib/vocabulary/mastery";

type Props = {
  word: PackWord;
  onResult: (correct: boolean) => void;
  /** Move on without a grade when the audio fails. */
  onSkip: () => void;
};

export function ListenAndType({ word, onResult, onSkip }: Props) {
  const inputId = useId();
  const [value, setValue] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  function submit() {
    if (locked) return;
    const grade = gradeTypedVi(value, word.vi);
    if (grade.ok) {
      setFeedback("Correct!");
      setLocked(true);
      onResult(true);
      playAnswerCue("correct");
      return;
    }
    setFeedback(grade.hint);
    if (grade.reason === "wrong_base") {
      setLocked(true);
      onResult(false);
      playAnswerCue("retry");
    }
    // wrong_diacritics / empty — soft hint only, no retry tap.
  }

  return (
    <div className="rounded-2xl bg-soft px-4 py-5">
      <h2 className="font-display text-lg text-ink">Listen, then type the word</h2>
      <ListenControls
        className="mt-3"
        text={word.vi}
        nativePath={vocabNativePathForWord(word)}
        onContinueWithoutAudio={onSkip}
      />
      <div className="mt-3 flex justify-end">
        <KeyboardSetupLink />
      </div>
      <label className="mt-4 block" htmlFor={inputId}>
        <span className="sr-only">Vietnamese spelling</span>
        <input
          id={inputId}
          className="mt-1 w-full rounded-xl border border-ink/15 bg-paper px-3 py-2.5 text-lg text-ink outline-none focus:border-coral"
          lang="vi"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          disabled={locked}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder="Type what you hear…"
        />
      </label>
      <button type="button" className="teacher-btn-primary mt-3 w-full" disabled={locked} onClick={submit}>
        Check
      </button>
      {feedback ? (
        <p
          className={`mt-3 text-sm ${feedback === "Correct!" ? "text-coral-ink" : "text-ink/75"}`}
          role="status"
        >
          {feedback}
        </p>
      ) : null}
    </div>
  );
}
