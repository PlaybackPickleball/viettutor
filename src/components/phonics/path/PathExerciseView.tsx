"use client";

import { useMemo, useRef, useState } from "react";
import { LetterTraceCanvas } from "@/components/LetterTraceCanvas";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { StrokeDemo } from "@/components/StrokeDemo";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import { PronunciationExercise } from "@/components/pronunciation/PronunciationExercise";
import { SyllableBuilder } from "@/components/phonics/SyllableBuilder";
import { WordArt } from "@/components/phonics/WordArt";
import { WordGloss } from "@/components/phonics/WordGloss";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { ViDiacriticHelper } from "@/components/vi/ViDiacriticHelper";
import { alphabetNativePathForGrapheme } from "@/lib/alphabetAudio";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import { detectToneId } from "@/lib/phonics/engine";
import {
  EXERCISE_TYPE_LABEL,
  STEP_ROLE_LABEL,
  getAudioAsset,
  resolveStepRole,
  type ExerciseOption,
  type PathExercise,
} from "@/lib/phonics/learningPath";
import { resolveWordArt } from "@/lib/phonics/wordArt";
import { PRONUNCIATION_COACH_OPT_IN } from "@/lib/pronunciation/coachTypes";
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

type Props = {
  exercise: PathExercise;
  index: number;
  total: number;
  onResult: (correct: boolean) => void;
  onContinue: () => void;
};

export function PathExerciseView({ exercise, index, total, onResult, onContinue }: Props) {
  const listenRef = useRef<ListenControlsHandle | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [buildReady, setBuildReady] = useState(false);
  const [heard, setHeard] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [readingPractice, setReadingPractice] = useState(false);
  const blindCheck =
    exercise.stepRole === "recognize" ||
    exercise.stepRole === "recall" ||
    exercise.type === "listen-choose" ||
    exercise.type === "listen-type";
  const canAnswer = heard || readingPractice || !blindCheck;
  const choiceOptions = useMemo(
    () => (exercise.options ? stableShuffle(exercise.options, exercise.id) : []),
    [exercise.id, exercise.options],
  );

  const stepRole = resolveStepRole(exercise);
  const asset = exercise.audioAssetId ? getAudioAsset(exercise.audioAssetId) : undefined;
  const audioText = exercise.audioUtterance;
  const alphabetPath = audioText ? alphabetNativePathForGrapheme(audioText) : null;
  const nativePath =
    asset?.status === "native" && asset.nativePath
      ? asset.nativePath
      : alphabetPath
        ? alphabetPath
        : // Still try placeholder nativePath if present; 404 falls through to TTS.
          asset?.nativePath;

  async function playAudio(slow = false) {
    if (!audioText && !nativePath) return;
    try {
      await speakVietnamese(audioText || asset?.utterance || "", {
        slow,
        nativePath,
        preferNative: Boolean(nativePath),
      });
    } catch {
      /* TTS optional — never invent a silent verified take */
    }
  }

  function judgeChoice(optionId: string) {
    if (solved) return;
    if (!canAnswer) {
      setFeedback("Listen first, or choose reading practice.");
      return;
    }
    setSelectedId(optionId);
    const ok = optionId === exercise.correctOptionId;
    onResult(ok);
    playAnswerCue(ok ? "correct" : "retry");
    if (ok) {
      setFeedback("Nice — that’s it.");
      setSolved(true);
      setShowHint(false);
    } else {
      setFeedback("Not quite — try again.");
      setShowHint(true);
    }
  }

  function finishUngraded(message: string) {
    if (solved) return;
    onResult(true);
    setSolved(true);
    setFeedback(message);
  }

  /** Hear / Say: one tap advances — no separate Next. */
  function finishAndAdvance(message?: string) {
    if (solved) return;
    onResult(true);
    setSolved(true);
    if (message) setFeedback(message);
    stopSpeaking();
    onContinue();
  }

  const choiceTypes = new Set([
    "listen-choose",
    "tone-detective",
    "sound-match",
    "missing-component",
    "review-challenge",
  ]);

  // One playback surface: Hear/Recall use ListenControls; Say uses PronunciationExercise.
  // Do not also show Play audio / Slow here for those types (duplicate Slow was a QA bug).
  const showListenReplay =
    Boolean(audioText) &&
    exercise.type !== "build-syllable" &&
    exercise.type !== "hear-sound" &&
    exercise.type !== "listen-type" &&
    exercise.type !== "speak-compare";

  function checkTypedRecall() {
    if (solved) return;
    const expected = exercise.targetWritten || exercise.audioUtterance || "";
    const grade = gradeTypedVi(typed, expected);
    if (grade.ok) {
      onResult(true);
      setSolved(true);
      setShowHint(false);
      setFeedback("Correct — recalled from listening.");
      playAnswerCue("correct");
      return;
    }
    onResult(false);
    setShowHint(true);
    setFeedback(grade.hint);
    // Soft diacritic hint — keep visual feedback, skip retry tap.
    if (grade.reason !== "wrong_diacritics") {
      playAnswerCue("retry");
    }
  }

  return (
    <div className="animate-riseIn space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs text-ink/45">
        <span>
          {index + 1} / {total} · {STEP_ROLE_LABEL[stepRole]} · {EXERCISE_TYPE_LABEL[exercise.type]}
        </span>
        <div className="mx-3 h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-all"
            style={{ width: `${((index + (solved ? 1 : 0)) / total) * 100}%` }}
          />
        </div>
      </div>

      <p className="font-display text-xl text-ink">
        {blindCheck && !solved && !showHint
          ? exercise.type === "listen-type"
            ? "Type what you hear."
            : "Which one did you hear?"
          : exercise.promptEn}
      </p>
      {exercise.promptVi && !(blindCheck && !solved && !showHint) ? (
        <p className="text-sm text-ink/50" lang="vi">
          {exercise.promptVi}
        </p>
      ) : null}
      {readingPractice ? (
        <p className="text-sm text-ink/60" role="status">
          Reading practice — sound was unavailable.
        </p>
      ) : null}

      {exercise.type === "hear-sound" && audioText ? (
        <div className="space-y-3">
          {exercise.targetWritten ? (
            <p className="text-center">
              <span className="font-hand text-6xl text-ink" lang="vi">
                {exercise.targetWritten}
              </span>
              {exercise.targetGlossEn ? (
                <span className="mt-1 block text-sm text-ink/50" lang="en">
                  {exercise.targetGlossEn}
                </span>
              ) : null}
            </p>
          ) : null}
          <ListenControls
            ref={listenRef}
            text={audioText}
            nativePath={nativePath}
            onListened={() => setHeard(true)}
          />
          {!solved ? (
            <button
              type="button"
              className="teacher-btn-primary w-full"
              onClick={() => {
                if (!heard) {
                  // Same playback path as the Listen button — not a disabled dead control.
                  void listenRef.current?.play(false);
                  return;
                }
                finishAndAdvance();
              }}
            >
              {heard ? "Continue → Recognize" : "Listen first"}
            </button>
          ) : null}
        </div>
      ) : null}

      {showListenReplay ? (
        <div className="space-y-2">
          <ListenControls
            text={audioText || ""}
            nativePath={nativePath}
            onListened={() => setHeard(true)}
          />
          {blindCheck && !heard && !readingPractice && !solved ? (
            <button
              type="button"
              className="teacher-btn-secondary w-full"
              onClick={() => setReadingPractice(true)}
            >
              Sound unavailable · reading practice
            </button>
          ) : null}
        </div>
      ) : null}

      {exercise.type === "build-syllable" && exercise.buildSteps ? (
        <SyllableBuilder
          steps={exercise.buildSteps}
          target={exercise.targetWritten}
          meaningEn={exercise.targetGlossEn}
          onAttempt={() => undefined}
          onComplete={() => {
            setBuildReady(true);
          }}
        />
      ) : null}

      {exercise.type === "build-syllable" && buildReady && !solved ? (
        <button
          type="button"
          className="teacher-btn-primary w-full"
          onClick={() => {
            onResult(true);
            setSolved(true);
            setFeedback("Syllable built — stamped.");
          }}
        >
          Continue
        </button>
      ) : null}

      {exercise.type === "speak-compare" ? (
        <div className="space-y-3">
          {exercise.targetWritten ? (
            resolveWordArt(exercise.targetWritten) ? (
              <WordGloss
                vi={exercise.targetWritten}
                en={exercise.targetGlossEn}
                size="lg"
                viClassName="font-hand text-5xl text-ink"
                enClassName="text-sm text-ink/50"
              />
            ) : (
              <p className="text-center">
                <span className="font-hand text-5xl text-ink" lang="vi">
                  {exercise.targetWritten}
                </span>
                {exercise.targetGlossEn ? (
                  <span className="mt-1 block text-sm text-ink/50" lang="en">
                    {exercise.targetGlossEn}
                  </span>
                ) : null}
              </p>
            )
          ) : null}
          {PRONUNCIATION_COACH_OPT_IN ? (
            <PronunciationExercise
              toneId={detectToneId(
                exercise.targetWritten || exercise.audioUtterance || "ma",
              )}
              dialect="southern"
              utterance={exercise.audioUtterance || exercise.targetWritten || ""}
              written={exercise.targetWritten || undefined}
              onCompleted={() => {
                if (!solved) {
                  finishAndAdvance();
                }
              }}
            />
          ) : (
            <SpeakCompareAssess
              itemId={exercise.id}
              expectedText={exercise.targetWritten || exercise.audioUtterance || ""}
              onPlayNative={() => void playAudio(false)}
              onPracticed={() => {
                if (!solved) {
                  finishAndAdvance();
                }
              }}
            />
          )}
          {!solved ? (
            <button
              type="button"
              className="teacher-btn-secondary w-full"
              title="Continue to Recall without recording credit"
              onClick={() => finishAndAdvance()}
            >
              Skip speaking
            </button>
          ) : null}
        </div>
      ) : null}

      {exercise.type === "listen-type" ? (
        <div className="space-y-3">
          <ListenControls
            text={audioText || exercise.targetWritten || ""}
            nativePath={nativePath}
            onListened={() => setHeard(true)}
          />
          {!heard && !readingPractice && !solved ? (
            <button
              type="button"
              className="teacher-btn-secondary w-full"
              onClick={() => setReadingPractice(true)}
            >
              Sound unavailable · reading practice
            </button>
          ) : null}
          <p className="text-sm text-ink/55">
            Type what you heard — the answer stays hidden until you check.
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="quiet-label">Your answer</span>
            <KeyboardSetupLink />
          </div>
          <label className="block">
            <span className="sr-only">Your answer</span>
            <input
              type="text"
              inputMode="text"
              lang="vi"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={typed}
              disabled={(!heard && !revealed && !readingPractice) || solved}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) checkTypedRecall();
              }}
              placeholder={heard ? "Type with diacritics…" : "Listen first…"}
              className="mt-2 w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 font-hand text-3xl text-ink outline-none ring-coral/40 focus:ring-2"
            />
          </label>
          <ViDiacriticHelper
            disabled={(!heard && !revealed && !readingPractice) || solved}
            onInsert={(ch) => setTyped((t) => t + ch)}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="teacher-btn-primary flex-1"
              disabled={(!heard && !readingPractice) || !typed.trim() || solved}
              onClick={checkTypedRecall}
            >
              Check
            </button>
            {!solved ? (
              <button
                type="button"
                className="teacher-btn-secondary text-sm"
                onClick={() => {
                  setRevealed(true);
                  setTyped(exercise.targetWritten || exercise.audioUtterance || "");
                  setShowHint(true);
                }}
              >
                Reveal
              </button>
            ) : null}
          </div>
          {revealed && !solved ? (
            <>
              <p className="text-center font-hand text-4xl text-coral" lang="vi">
                {exercise.targetWritten}
              </p>
              <button
                type="button"
                className="teacher-btn-secondary w-full"
                onClick={() => finishUngraded("Revealed — continue and try recall again later.")}
              >
                Continue
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {exercise.type === "write-trace" && exercise.traceGrapheme ? (
        <div className="space-y-3">
          <p className="text-center text-xs text-ink/45">
            Optional Mali handwriting · shape practice — no accuracy claim
          </p>
          {(exercise.traceStrokes?.length ?? 0) > 0 ? (
            <StrokeDemo
              strokes={exercise.traceStrokes!}
              grapheme={exercise.traceGrapheme}
              autoPlay
            />
          ) : (
            <p className="text-center font-hand text-6xl text-ink/30" lang="vi">
              {exercise.traceGrapheme}
            </p>
          )}
          <LetterTraceCanvas
            strokes={exercise.traceStrokes ?? []}
            grapheme={exercise.traceGrapheme}
            praiseMode="unrecognized"
            idleHint="Trace the Mali model — practice only."
            onTraceComplete={() =>
              finishUngraded("Trace stamped — handwriting is practice, not scored.")
            }
          />
          {!solved ? (
            <button
              type="button"
              className="teacher-btn-secondary w-full"
              onClick={() =>
                finishUngraded("Write stamped — continue (no handwriting accuracy score).")
              }
            >
              Skip trace / continue
            </button>
          ) : null}
        </div>
      ) : null}

      {exercise.type === "read-without-help" ? (
        <div className="space-y-3 text-center">
          {resolveWordArt(exercise.targetWritten) ? (
            <WordGloss
              vi={exercise.targetWritten}
              en={revealed ? exercise.targetGlossEn : undefined}
              size="lg"
              viClassName="font-hand text-5xl text-ink"
              enClassName="text-sm text-ink/55"
            />
          ) : (
            <p className="font-hand text-5xl text-ink" lang="vi">
              {exercise.targetWritten}
            </p>
          )}
          {revealed && exercise.targetGlossEn && !resolveWordArt(exercise.targetWritten) ? (
            <p className="text-sm text-ink/55" lang="en">
              {exercise.targetGlossEn}
            </p>
          ) : null}
          {!revealed ? (
            <button
              type="button"
              className="teacher-btn-secondary w-full"
              onClick={() => setRevealed(true)}
            >
              Reveal meaning
            </button>
          ) : null}
          {!solved ? (
            <button
              type="button"
              className="teacher-btn-primary w-full"
              onClick={() => {
                onResult(true);
                setSolved(true);
                setFeedback("Reading stamped.");
              }}
            >
              Continue
            </button>
          ) : null}
        </div>
      ) : null}

      {choiceTypes.has(exercise.type) && choiceOptions.length ? (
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
                className={`ami-card flex flex-col items-center px-3 py-4 text-center transition disabled:opacity-45 ${
                  selected || correctPick
                    ? "bg-coral/15 ring-2 ring-coral border-coral shadow-[0_0_0_1px_rgba(224,122,74,0.45)]"
                    : "hover:bg-paper hover:ring-1 hover:ring-coral/30"
                } ${solved && !correctPick ? "opacity-45" : ""}`}
                onClick={() => judgeChoice(opt.id)}
              >
                <span className="font-hand text-2xl text-ink" lang="vi">
                  {opt.label}
                </span>
                {art && (!blindCheck || solved || showHint) ? (
                  <WordArt
                    artId={art.artId}
                    kind={art.kind}
                    alt={blindCheck && !solved ? "" : art.alt}
                    size="sm"
                    className="mt-2"
                  />
                ) : null}
                {opt.glossEn && (!blindCheck || solved || showHint) ? (
                  <span className="mt-1 text-[11px] leading-snug text-ink/40" lang="en">
                    {opt.glossEn}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {showHint && !solved ? (
        <p className="rounded-2xl bg-soft px-4 py-3 text-sm text-ink/70">
          Hint: {exercise.hintEn}
        </p>
      ) : null}

      {feedback ? <p className="text-sm text-ink/70">{feedback}</p> : null}

      {solved && exercise.type !== "hear-sound" && exercise.type !== "speak-compare" ? (
        <button
          type="button"
          className="teacher-btn-primary w-full"
          onClick={() => {
            stopSpeaking();
            onContinue();
          }}
        >
          Next
        </button>
      ) : !solved && (!blindCheck || canAnswer) ? (
        <button
          type="button"
          className="text-sm text-ink/45 underline-offset-2 hover:underline"
          onClick={() => setShowHint(true)}
        >
          Need a hint?
        </button>
      ) : null}
    </div>
  );
}
