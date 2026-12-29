"use client";

import { useState } from "react";
import { LocalMicRecorder } from "@/components/LocalMicRecorder";
import { LineReplay } from "@/components/liveTutor/LineReplay";
import { phraseMatches } from "@/lib/liveTutor/practice";
import type { Correction } from "@/lib/liveTutor/recap";

export function FixPractice({
  correction,
  onSave,
  saved,
}: {
  correction: Correction;
  onSave?: () => void;
  saved?: boolean;
}) {
  const [mode, setMode] = useState<"type" | "say" | null>(null);
  const [attempt, setAttempt] = useState("");
  const [tries, setTries] = useState(0);
  const [result, setResult] = useState<"ok" | "retry" | "done" | null>(null);

  const check = (text: string) => {
    const ok = phraseMatches(text, correction.better);
    const next = tries + 1;
    setTries(next);
    if (ok) setResult("ok");
    else if (next >= 2) setResult("done");
    else setResult("retry");
  };

  return (
    <div className="mt-3 rounded-xl bg-soft px-3 py-3">
      <p className="text-sm font-semibold text-ink">Practice this correction</p>
      <p className="mt-0.5 text-xs text-ink/75">AI suggestion. Hear it, then type or say the better phrase. One retry.</p>
      <LineReplay text={correction.better} />
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" className="teacher-btn-secondary !min-h-11 !px-2.5 !text-sm" onClick={() => setMode("type")}>
          Type it
        </button>
        <button type="button" className="teacher-btn-secondary !min-h-11 !px-2.5 !text-sm" onClick={() => setMode("say")}>
          Say it
        </button>
        {onSave ? (
          <button type="button" className="teacher-btn-secondary !min-h-11 !px-2.5 !text-sm" disabled={saved} onClick={onSave}>
            {saved ? "Saved to revisit" : "Save to revisit"}
          </button>
        ) : null}
      </div>
      {mode === "type" ? (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (result === "ok" || result === "done") return;
            check(attempt);
          }}
        >
          <input
            className="field min-w-0 flex-1"
            aria-label={`Type the corrected phrase ${correction.better}`}
            value={attempt}
            onChange={(e) => setAttempt(e.target.value)}
            disabled={result === "ok" || result === "done"}
          />
          <button type="submit" className="teacher-btn-secondary !px-3" disabled={!attempt.trim() || result === "ok" || result === "done"}>
            Check
          </button>
        </form>
      ) : null}
      {mode === "say" ? (
        <div className="mt-2">
          <p className="text-sm text-ink">
            Say:{" "}
            <span className="font-semibold" lang="vi">
              {correction.better}
            </span>
          </p>
          <LocalMicRecorder quiet label="Record yourself to compare" />
          {result !== "ok" && result !== "done" ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setTries((n) => n + 1);
                  setResult("ok");
                }}
              >
                I said it
              </button>
              {tries === 0 ? (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setTries(1);
                    setResult("retry");
                  }}
                >
                  Try once more
                </button>
              ) : (
                <button type="button" className="text-link" onClick={() => setResult("done")}>
                  Show the phrase
                </button>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
      {result === "ok" ? <p className="mt-2 text-sm text-ink">That matches. Nice work.</p> : null}
      {result === "retry" ? <p className="mt-2 text-sm text-ink">Not quite. Try once more.</p> : null}
      {result === "done" ? (
        <p className="mt-2 text-sm text-ink">
          The phrase to practice is{" "}
          <span className="font-semibold" lang="vi">
            {correction.better}
          </span>
          .
        </p>
      ) : null}
    </div>
  );
}
