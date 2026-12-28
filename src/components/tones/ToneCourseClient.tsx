"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StampEarned } from "@/components/learn/StampEarned";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ListenControls } from "@/components/ListenControls";
import { PitchCalibration } from "@/components/tones/PitchCalibration";
import { ToneListeningQuiz } from "@/components/tones/ToneListeningQuiz";
import { ToneMarkAnimation } from "@/components/tones/ToneMarkAnimation";
import { ToneOverview } from "@/components/tones/ToneOverview";
import { TonePitchGraph } from "@/components/tones/TonePitchGraph";
import { TonePronunciationPractice } from "@/components/tones/TonePronunciationPractice";
import { ToneTracingPractice } from "@/components/tones/ToneTracingPractice";
import { markJourneyLessonComplete } from "@/lib/journey";
import { recordExerciseResult, loadPathProgress } from "@/lib/phonics/learningPath";
import { playAnswerCue } from "@/lib/sfx";
import {
  COMBINED_DIACRITICS,
  DIACRITIC_CHAINS,
  DIACRITIC_RULES,
  VOWEL_DIACRITICS,
  allTonesMastered,
  continueToneHref,
  loadToneProgress,
  markToneChapterDone,
  pitchPathFor,
  setToneDialect,
  TONE_CARDS,
  TONE_CHAPTERS,
  TONE_MASTERY_THRESHOLD,
  tonesMasteredCount,
  type ToneChapterId,
  type ToneDialect,
  type ToneId,
  type ToneProgressState,
} from "@/lib/tones";

type PracticeMode = "menu" | "listen" | "graph" | "trace" | "say" | "done";

function chapterFromQuery(): ToneChapterId | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search).get("chapter");
  if (
    q === "intro" ||
    q === "pitch" ||
    q === "tones" ||
    q === "regional" ||
    q === "diacritics" ||
    q === "practice"
  ) {
    return q;
  }
  return null;
}

function firstIncomplete(state: ToneProgressState): ToneChapterId {
  for (const ch of TONE_CHAPTERS) {
    if (!state.chaptersDone[ch.id]) return ch.id;
  }
  return "practice";
}

function randomTone(): ToneId {
  return TONE_CARDS[Math.floor(Math.random() * TONE_CARDS.length)]!.id;
}

export function ToneCourseClient() {
  const [state, setState] = useState<ToneProgressState | null>(null);
  const [chapter, setChapter] = useState<ToneChapterId>("intro");
  const [toneIdx, setToneIdx] = useState(0);
  const [practice, setPractice] = useState<PracticeMode>("menu");
  const [graphTarget, setGraphTarget] = useState<ToneId>("sac");
  const [graphPick, setGraphPick] = useState<string | null>(null);
  const [result, setResult] = useState("");

  useEffect(() => {
    const loaded = loadToneProgress();
    setState(loaded);
    setChapter(chapterFromQuery() ?? firstIncomplete(loaded));
  }, []);

  const graphChoices = useMemo(() => {
    const target = TONE_CARDS.find((c) => c.id === graphTarget) ?? TONE_CARDS[1]!;
    const distractors = TONE_CARDS.filter((c) => c.id !== target.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    return [target, ...distractors].sort(() => Math.random() - 0.5);
  }, [graphTarget, practice]);

  if (!state) {
    return (
      <div className="studio-shell">
        <p className="mt-10 text-ink/75">Loading tones…</p>
      </div>
    );
  }

  const dialect = state.dialect;
  const graphCard = TONE_CARDS.find((c) => c.id === graphTarget) ?? TONE_CARDS[0]!;
  const card = TONE_CARDS[toneIdx]!;
  const mastered = tonesMasteredCount(state);
  const chMeta = TONE_CHAPTERS.find((c) => c.id === chapter)!;

  function go(next: ToneChapterId) {
    setChapter(next);
    setPractice("menu");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("chapter", next);
      window.history.replaceState({}, "", url.toString());
    }
  }

  function finishChapter(id: ToneChapterId, next: ToneChapterId) {
    setState(markToneChapterDone(id));
    if (id === "intro") markJourneyLessonComplete("u2-l04");
    go(next);
  }

  function setDialect(d: ToneDialect) {
    setState(setToneDialect(d));
  }

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref="/learn"
        backLabel="Learn"
        title={chapter === "tones" ? `${card.nameVi} · ${card.nameEn} tone` : chMeta.titleEn}
        step={chMeta.order}
        total={TONE_CHAPTERS.length}
      />
      <details className="mb-4 rounded-2xl bg-soft px-4">
        <summary className="flex cursor-pointer items-center text-sm font-medium text-ink">
          All tone chapters
        </summary>
        <ul className="pb-3">
          {TONE_CHAPTERS.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 text-left text-sm text-ink"
                aria-current={c.id === chapter ? "step" : undefined}
                onClick={() => go(c.id)}
              >
                <span className={c.id === chapter ? "font-semibold" : undefined}>
                  {c.order}. {c.titleEn}
                </span>
                {state.chaptersDone[c.id] ? <span className="text-ink/75">Done</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </details>

      {chapter === "intro" ? (
        <ToneOverview dialect={dialect} onContinue={() => finishChapter("intro", "pitch")} />
      ) : null}

      {chapter === "pitch" ? (
        <PitchCalibration
          baselineHz={state.baselinePitchHz}
          onDone={() => finishChapter("pitch", "tones")}
          onSkip={() => finishChapter("pitch", "tones")}
        />
      ) : null}

      {chapter === "tones" ? (
        <div className="space-y-4">
          <p className="text-sm text-ink/75">
            Tone {card.order} of {TONE_CARDS.length}
          </p>
          <div className={`rounded-2xl px-4 py-4 ${card.rowClass}`}>
            <p className="font-hand text-5xl text-ink" lang="vi">
              {card.written}
            </p>
            <p className="mt-1 text-sm text-ink/75">{card.meaningEn}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink/75">{card.teachEn}</p>
          </div>

          <TonePitchGraph
            showNaturalPitch
            curves={[
              {
                path: pitchPathFor(card, dialect),
                color: card.accentStroke,
                label: card.nameVi,
              },
            ]}
          />

          <ToneMarkAnimation
            strokePath={card.markStrokePath}
            markChar={card.markChar}
            guideEn={card.strokeGuideEn}
            accent={card.accentStroke}
            empty={card.id === "ngang"}
          />

          <p className="text-xs text-ink/75">
            {dialect === "southern" ? card.southernNoteEn : card.northernNoteEn}
          </p>

          <button
            type="button"
            className="text-link"
            onClick={() =>
              toneIdx < TONE_CARDS.length - 1 ? setToneIdx((i) => i + 1) : finishChapter("tones", "regional")
            }
          >
            {toneIdx < TONE_CARDS.length - 1 ? "Look at the next tone" : "Go to accents, North and South"}
          </button>
        </div>
      ) : null}
      {chapter === "tones" ? (
        <LessonAction>
          <Link href={`/dau-thanh/${card.id}`} className="teacher-btn-primary w-full text-center">
            Practice {card.nameVi}
          </Link>
        </LessonAction>
      ) : null}

      {chapter === "regional" ? (
        <div className="space-y-4">
          <p className="text-ink/80">
            In much of the South, hỏi and ngã sound the same when people speak, and they are still written
            differently. Either answer counts as right when you listen to a Southern voice.
          </p>
          <section className="ami-card px-4 py-4">
            <p className="quiet-label">Listening accent</p>
            <div className="mt-2 flex gap-2">
              {(
                [
                  ["southern", "Southern"],
                  ["northern", "Northern"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`flex-1 rounded-2xl px-3 py-2 text-sm font-semibold ${
                    dialect === id ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink/75"
                  }`}
                  onClick={() => setDialect(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
          <div className="grid grid-cols-2 gap-2">
            {(["hoi", "nga"] as const).map((id) => {
              const c = TONE_CARDS.find((x) => x.id === id)!;
              return (
                <div key={id} className={`rounded-2xl px-3 py-3 ${c.rowClass}`}>
                  <p className="font-display capitalize text-ink">{c.nameVi}</p>
                  <p className="font-hand text-2xl" style={{ color: c.accentStroke }} lang="vi">
                    {c.written}
                  </p>
                  <TonePitchGraph
                    height={100}
                    showNaturalPitch={false}
                    curves={[{ path: pitchPathFor(c, dialect), color: c.accentStroke }]}
                  />
                  <p className="mt-1 text-xs text-ink/75">
                    {dialect === "southern" ? c.southernNoteEn : c.northernNoteEn}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      {chapter === "regional" ? (
        <LessonAction>
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => finishChapter("regional", "diacritics")}
          >
            Continue
          </button>
        </LessonAction>
      ) : null}

      {chapter === "diacritics" ? (
        <div className="space-y-4">
          <p className="text-ink/80">
            A tone mark changes the tone. A vowel mark makes it a different vowel. One letter can carry both.
          </p>
          <section className="ami-card px-4 py-4">
            <p className="quiet-label">Vowel marks</p>
            <p className="mt-1 text-xs text-ink/75">These change the vowel, not the tone.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {VOWEL_DIACRITICS.map((v) => (
                <span
                  key={v.letter}
                  className="inline-flex items-center gap-2 rounded-xl bg-soft px-3 py-2"
                  title={v.glossEn}
                >
                  <span className="font-hand text-2xl text-ink" lang="vi">
                    {v.letter}
                  </span>
                  <ListenControls text={v.letter} compact />
                </span>
              ))}
            </div>
          </section>

          <section className="ami-card px-4 py-4">
            <p className="quiet-label">Both marks together</p>
            <p className="mt-1 text-xs text-ink/75">
              A vowel mark and a tone mark on one letter. Each syllable still has one tone.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {COMBINED_DIACRITICS.map((c) => (
                <div
                  key={c.letter}
                  className="flex flex-col items-center gap-1.5 rounded-2xl bg-soft/80 px-2 py-3"
                >
                  <span className="font-hand text-3xl text-coral-ink" lang="vi">
                    {c.letter}
                  </span>
                  <span className="text-center text-xs leading-tight text-ink/75">{c.glossEn}</span>
                  <ListenControls text={c.letter} compact />
                </div>
              ))}
            </div>
          </section>

          <p className="quiet-label">How they stack</p>
          <ul className="space-y-2">
            {DIACRITIC_CHAINS.map((chain) => (
              <li
                key={chain.steps.join("-")}
                className="ami-card flex flex-wrap items-center gap-2 px-4 py-3"
              >
                {chain.steps.map((s, i) => (
                  <span key={s} className="inline-flex items-center gap-2">
                    <span className="font-hand text-3xl text-ink" lang="vi">
                      {s}
                    </span>
                    {i < chain.steps.length - 1 ? <span className="text-ink/75">→</span> : null}
                  </span>
                ))}
                <span className="w-full text-xs text-ink/75">{chain.noteEn}</span>
              </li>
            ))}
          </ul>
          <ul className="space-y-1 text-sm text-ink/75">
            {DIACRITIC_RULES.map((r) => (
              <li key={r}>· {r}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {chapter === "diacritics" ? (
        <LessonAction>
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => finishChapter("diacritics", "practice")}
          >
            Continue
          </button>
        </LessonAction>
      ) : null}

      {chapter === "practice" ? (
        <>
          <StampEarned />
          {practice === "menu" ? (
            <div className="space-y-2">
              <p className="text-ink/80">
                {mastered} of {TONE_CARDS.length} tones learned.
              </p>
              {(
                [
                  ["listen", "Listen and choose"],
                  ["graph", "Match the pitch picture"],
                  ["trace", "Write the marks"],
                  ["say", "Say the tones"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="teacher-btn-secondary w-full justify-start"
                  onClick={() => {
                    if (id === "graph") setGraphTarget(randomTone());
                    else setToneIdx(0);
                    setGraphPick(null);
                    setPractice(id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          {practice === "listen" ? (
            <ToneListeningQuiz
              dialect={dialect}
              onComplete={(correct, total) => {
                if (total > 0) {
                  recordExerciseResult(
                    loadPathProgress(),
                    ["tone-six-ma", "listen-discriminate"],
                    correct / total >= TONE_MASTERY_THRESHOLD,
                  );
                  setState(markToneChapterDone("practice"));
                }
                setResult(
                  total > 0
                    ? `${correct} of ${total} correct.`
                    : "The audio didn’t play, so nothing was graded.",
                );
                setPractice("done");
              }}
            />
          ) : null}

          {practice === "graph" ? (
            <section className="space-y-3" aria-live="polite">
              <h2 className="font-display text-xl text-ink">Which picture is {graphCard.nameVi}?</h2>
              {graphChoices.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={Boolean(graphPick)}
                  aria-label={graphPick ? undefined : `Picture ${i + 1}`}
                  className="answer block w-full px-3 py-2 text-left"
                  data-answer={
                    !graphPick
                      ? undefined
                      : c.id === graphTarget
                        ? "correct"
                        : graphPick === c.id
                          ? "wrong"
                          : undefined
                  }
                  onClick={() => {
                    setGraphPick(c.id);
                    playAnswerCue(c.id === graphTarget ? "correct" : "retry");
                    if (c.id !== graphTarget)
                      recordExerciseResult(loadPathProgress(), [graphCard.skillId], false);
                  }}
                >
                  <TonePitchGraph
                    height={88}
                    showNaturalPitch={false}
                    curves={[{ path: pitchPathFor(c, dialect), color: c.accentStroke }]}
                  />
                  {graphPick ? (
                    <span className="text-sm text-ink/75">
                      {c.nameVi} · {c.written}
                    </span>
                  ) : null}
                </button>
              ))}
              {graphPick ? (
                <p className="text-sm font-medium text-ink" role="status">
                  {graphPick === graphTarget ? "Correct." : `Not quite. ${graphCard.contourHintEn}`}
                </p>
              ) : null}
            </section>
          ) : null}

          {practice === "trace" ? <ToneTracingPractice key={card.id} toneId={card.id} /> : null}
          {practice === "say" ? (
            <TonePronunciationPractice
              toneId={card.id}
              dialect={dialect}
              baselineHz={state.baselinePitchHz}
            />
          ) : null}
          {practice === "done" ? <p className="font-display text-xl text-ink">{result}</p> : null}

          {practice !== "listen" ? (
            <LessonAction>
              {practice === "menu" ? (
                <Link
                  href={allTonesMastered(state) ? "/dau-thanh/mastery" : continueToneHref(state)}
                  className="teacher-btn-primary w-full text-center"
                >
                  {allTonesMastered(state) ? "Take the tone check" : "Continue learning the tones"}
                </Link>
              ) : practice === "trace" || practice === "say" ? (
                <button
                  type="button"
                  className="teacher-btn-primary w-full"
                  onClick={() =>
                    toneIdx < TONE_CARDS.length - 1 ? setToneIdx((i) => i + 1) : setPractice("menu")
                  }
                >
                  {toneIdx < TONE_CARDS.length - 1 ? "Next tone" : "Finish"}
                </button>
              ) : (
                <button
                  type="button"
                  className="teacher-btn-primary w-full"
                  disabled={practice === "graph" && !graphPick}
                  onClick={() => setPractice("menu")}
                >
                  {practice === "graph" ? "Finish" : "More practice"}
                </button>
              )}
              {practice === "menu" && !allTonesMastered(state) ? (
                <Link href="/dau-thanh/mastery" className="text-link">
                  Take the tone check now
                </Link>
              ) : null}
            </LessonAction>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
