"use client";

import { useMemo, useRef, useState } from "react";
import { LetterTraceCanvas } from "@/components/LetterTraceCanvas";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { StrokeDemo } from "@/components/StrokeDemo";
import { LessonAction } from "@/components/lesson/LessonAction";
import { PronunciationExercise } from "@/components/pronunciation/PronunciationExercise";
import { SyllableBuilder } from "@/components/phonics/SyllableBuilder";
import { WordArt } from "@/components/phonics/WordArt";
import { WordGloss } from "@/components/phonics/WordGloss";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { ViDiacriticHelper } from "@/components/vi/ViDiacriticHelper";
import { alphabetNativePathForGrapheme } from "@/lib/alphabetAudio";
import { stopSpeaking } from "@/lib/audio";
import { detectToneId } from "@/lib/phonics/engine";
import {
  STEP_ROLE_LABEL,
  getAudioAsset,
  resolveStepRole,
  type ExerciseOption,
  type PathExercise,
} from "@/lib/phonics/learningPath";
import { resolveWordArt } from "@/lib/phonics/wordArt";
import { playAnswerCue } from "@/lib/sfx";
import { gradeTypedVi } from "@/lib/vocabulary/mastery/typing";

/** Shuffle once per exercise id so the correct choice is not always first. */
function stableShuffle(options: ExerciseOption[], seedText: string): ExerciseOption[] {
  const copy = [...options];
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const current = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = current;
  }
  return copy;
}

export type ExerciseOutcome = "correct" | "wrong" | "ungraded";

type Props = {
  exercise: PathExercise;
  /** "ungraded" moves the lesson on without counting as a success. */
  onResult: (outcome: ExerciseOutcome) => void;
  onContinue: () => void;
};

const CHOICE_TYPES = new Set([
  "listen-choose",
  "tone-detective",
  "sound-match",
  "missing-component",
  "review-challenge",
]);

function sameText(a: string, b: string): boolean {
  const clean = (t: string) => t.normalize("NFC").toLocaleLowerCase("vi").replace(/[.…?!]/g, "").trim();
  return clean(a) === clean(b);
}

/** A listening question: the answer must not be readable on screen first. */
export function hearsBeforeReading(exercise: PathExercise): boolean {
  return Boolean(exercise.audioUtterance) && (CHOICE_TYPES.has(exercise.type) || exercise.type === "listen-type");
}

export function PathExerciseView({ exercise, onResult, onContinue }: Props) {
  const listenRef = useRef<ListenControlsHandle | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [heard, setHeard] = useState(false);
  const [practiced, setPracticed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  const audioText = exercise.audioUtterance;
  const isChoice = CHOICE_TYPES.has(exercise.type);
  const listeningCheck = hearsBeforeReading(exercise);
  const canAnswer = heard || !listeningCheck;
  const choiceOptions = useMemo(
    () => (exercise.options ? stableShuffle(exercise.options, exercise.id) : []),
    [exercise.id, exercise.options],
  );

  const asset = exercise.audioAssetId ? getAudioAsset(exercise.audioAssetId) : undefined;
  const alphabetPath = audioText ? alphabetNativePathForGrapheme(audioText) : null;
  const nativePath =
    asset?.status === "native" && asset.nativePath
      ? asset.nativePath
      : alphabetPath
        ? alphabetPath
        : // Still try placeholder nativePath if present; 404 falls through to TTS.
          asset?.nativePath;

  // The written prompt can name the answer, so keep it back until the learner has answered.
  const correctLabel = exercise.options?.find((o) => o.id === exercise.correctOptionId)?.label;
  const promptNamesAnswer =
    exercise.type === "listen-type" ||
    (listeningCheck &&
      correctLabel !== undefined &&
      sameText(correctLabel.split(" · ")[0] ?? correctLabel, audioText ?? ""));
  const hidePrompt = promptNamesAnswer && !solved;

  function moveOn() {
    stopSpeaking();
    onContinue();
  }

  function moveOnUngraded() {
    if (!solved) onResult("ungraded");
    moveOn();
  }

  function judgeChoice(optionId: string) {
    if (solved || !canAnswer) return;
    setSelectedId(optionId);
    const ok = optionId === exercise.correctOptionId;
    onResult(ok ? "correct" : "wrong");
    playAnswerCue(ok ? "correct" : "retry");
    setFeedback(ok ? "Nice, that’s it." : "Not quite. Try again.");
    if (ok) setSolved(true);
  }

  function checkTypedRecall() {
    if (solved || !typed.trim()) return;
    const grade = gradeTypedVi(typed, exercise.targetWritten || audioText || "");
    onResult(grade.ok ? "correct" : "wrong");
    if (grade.ok) {
      setSolved(true);
      setFeedback("Correct. You wrote what you heard.");
      playAnswerCue("correct");
      return;
    }
    setFeedback(grade.hint);
    // A wrong mark keeps its visual hint without the retry sound.
    if (grade.reason !== "wrong_diacritics") playAnswerCue("retry");
  }

  function revealAnswer() {
    onResult("ungraded");
    setRevealed(true);
    setSolved(true);
    setTyped(exercise.targetWritten || audioText || "");
    setFeedback("Here’s the answer. You’ll see this again in review.");
  }

  const word = exercise.targetWritten;
  const showWord =
    Boolean(word) && ["hear-sound", "speak-compare", "read-without-help"].includes(exercise.type);
  const showMeaning = exercise.type !== "read-without-help" || revealed;

  return (
    <div className="flex flex-1 animate-riseIn flex-col">
      <div className="space-y-4">
        <div>
          <p className="text-sm font-medium text-ink/75">{STEP_ROLE_LABEL[resolveStepRole(exercise)]}</p>
          <h2 className="mt-0.5 font-display text-xl text-ink">
            {hidePrompt
              ? exercise.type === "listen-type"
                ? "Type what you hear."
                : "Which one did you hear?"
              : exercise.promptEn}
          </h2>
        </div>

        {showWord && word ? (
          resolveWordArt(word) ? (
            <WordGloss
              vi={word}
              en={showMeaning ? exercise.targetGlossEn : undefined}
              size="lg"
              viClassName="font-hand text-5xl text-ink"
              enClassName="text-sm text-ink/75"
            />
          ) : (
            <p className="text-center">
              <span className="font-hand text-5xl text-ink" lang="vi">
                {word}
              </span>
              {showMeaning && exercise.targetGlossEn ? (
                <span className="mt-1 block text-sm text-ink/75">{exercise.targetGlossEn}</span>
              ) : null}
            </p>
          )
        ) : null}

        {audioText && exercise.type !== "build-syllable" && exercise.type !== "speak-compare" ? (
          <ListenControls
            ref={listenRef}
            text={audioText}
            nativePath={nativePath}
            onListened={() => setHeard(true)}
            onContinueWithoutAudio={moveOnUngraded}
          />
        ) : null}

        {listeningCheck && !heard && !solved ? (
          <p className="text-sm text-ink/75">Listen, then answer.</p>
        ) : null}

        {exercise.type === "build-syllable" && exercise.buildSteps ? (
          <SyllableBuilder
            steps={exercise.buildSteps}
            target={exercise.targetWritten}
            meaningEn={exercise.targetGlossEn}
            onComplete={() => setPracticed(true)}
            onContinueWithoutAudio={moveOnUngraded}
          />
        ) : null}

        {exercise.type === "speak-compare" ? (
          <PronunciationExercise
            toneId={detectToneId(word || audioText || "ma")}
            dialect="southern"
            utterance={audioText || word || ""}
            written={word || undefined}
            showWritten={false}
            onCompleted={() => setPracticed(true)}
          />
        ) : null}

        {exercise.type === "listen-type" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`${exercise.id}-answer`} className="quiet-label">
                Your answer
              </label>
              <KeyboardSetupLink />
            </div>
            <input
              id={`${exercise.id}-answer`}
              type="text"
              inputMode="text"
              lang="vi"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={typed}
              disabled={!heard || solved}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) checkTypedRecall();
              }}
              placeholder={heard ? "Type with marks…" : "Listen first…"}
              className="w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink outline-none ring-coral/40 focus:ring-2"
            />
            <ViDiacriticHelper
              disabled={!heard || solved}
              onInsert={(ch) => setTyped((t) => t + ch)}
            />
          </div>
        ) : null}

        {exercise.type === "write-trace" && exercise.traceGrapheme ? (
          <div className="space-y-3">
            {(exercise.traceStrokes?.length ?? 0) > 0 ? (
              <StrokeDemo strokes={exercise.traceStrokes!} grapheme={exercise.traceGrapheme} autoPlay />
            ) : null}
            <LetterTraceCanvas
              strokes={exercise.traceStrokes ?? []}
              grapheme={exercise.traceGrapheme}
              praiseMode="unrecognized"
              idleHint="Trace over the letter. This is practice and isn’t scored."
              onTraceComplete={() => setPracticed(true)}
            />
          </div>
        ) : null}

        {exercise.type === "read-without-help" && !revealed ? (
          <button type="button" className="teacher-btn-secondary w-full" onClick={() => setRevealed(true)}>
            Reveal meaning
          </button>
        ) : null}

        {isChoice && choiceOptions.length ? (
          <div className="grid grid-cols-2 gap-2">
            {choiceOptions.map((opt) => {
              const art = resolveWordArt(opt.label);
              const selected = selectedId === opt.id;
              const correctPick = solved && opt.id === exercise.correctOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={solved || !canAnswer}
                  aria-pressed={selected}
                  className={`ami-card flex flex-col items-center px-3 py-4 text-center transition disabled:opacity-60 ${
                    selected || correctPick
                      ? "border-coral bg-coral/15 ring-2 ring-coral disabled:opacity-100"
                      : "hover:bg-paper hover:ring-1 hover:ring-coral/30"
                  }`}
                  onClick={() => judgeChoice(opt.id)}
                >
                  <span className="font-hand text-2xl text-ink" lang="vi">
                    {opt.label}
                  </span>
                  {art && solved ? (
                    <WordArt artId={art.artId} kind={art.kind} alt={art.alt} size="sm" className="mt-2" />
                  ) : null}
                  {opt.glossEn && solved ? (
                    <span className="mt-1 text-xs leading-snug text-ink/75" lang="en">
                      {opt.glossEn}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {feedback ? (
          <p className="text-sm font-medium text-ink" role="status">
            {feedback}
          </p>
        ) : null}

        {!solved && (isChoice || exercise.type === "listen-type") && canAnswer ? (
          <div className="flex flex-wrap gap-x-5">
            {showHint ? (
              <p className="w-full rounded-2xl bg-soft px-4 py-3 text-sm text-ink/80">Hint: {exercise.hintEn}</p>
            ) : (
              <button type="button" className="text-link" onClick={() => setShowHint(true)}>
                Need a hint?
              </button>
            )}
            {exercise.type === "listen-type" ? (
              <button type="button" className="text-link" onClick={revealAnswer}>
                Show the answer
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <LessonAction>
        {exercise.type === "hear-sound" ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => (heard ? moveOnUngraded() : void listenRef.current?.play(false))}
          >
            {heard ? "Continue" : "Listen first"}
          </button>
        ) : exercise.type === "listen-type" && !solved ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!heard || !typed.trim()}
            onClick={checkTypedRecall}
          >
            Check
          </button>
        ) : isChoice || exercise.type === "listen-type" ? (
          <button type="button" className="teacher-btn-primary w-full" disabled={!solved} onClick={moveOn}>
            Next
          </button>
        ) : exercise.type === "read-without-help" || practiced ? (
          <button type="button" className="teacher-btn-primary w-full" onClick={moveOnUngraded}>
            Continue
          </button>
        ) : (
          <button type="button" className="teacher-btn-secondary w-full" onClick={moveOnUngraded}>
            {exercise.type === "speak-compare"
              ? "Skip speaking"
              : exercise.type === "write-trace"
                ? "Skip tracing"
                : "Skip this step"}
          </button>
        )}
      </LessonAction>
    </div>
  );
}
