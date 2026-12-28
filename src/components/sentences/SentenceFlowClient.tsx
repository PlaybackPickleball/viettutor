"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonResult } from "@/components/lesson/LessonResult";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ListenControls, type ListenControlsHandle } from "@/components/ListenControls";
import { SpeakCompareAssess } from "@/components/phonics/path/SpeakCompareAssess";
import { stopSpeaking } from "@/lib/audio";
import { finishLessonScore, markFirstAnswer, type LessonScore } from "@/lib/learn/stars";
import { forgetTabPage } from "@/lib/nav/memory";
import { playAnswerCue } from "@/lib/sfx";
import {
  buildApplyChoices,
  completeEssentialLesson,
  getEssentialLesson,
  getEssentialSentence,
  isEssentialLessonUnlocked,
  isSentenceComplete,
  lessonSentences,
  listEssentialLessons,
  loadSentencesProgress,
  markStageDone,
  nextSentenceInLesson,
  SENTENCE_STAGES,
  sentenceNativePathForOrder,
  type SentenceStage,
} from "@/lib/sentences";
import { getPackWord } from "@/lib/vocabulary";

type Props = { lessonId: string; sentenceId: string };

const STAGE_TITLE: Record<SentenceStage, string> = {
  "look-listen": "Listen to the sentence",
  words: "Tap each word to hear it",
  "danh-van": "Read it word by word",
  speak: "Say it aloud",
  apply: "What does it mean?",
};

export function SentenceFlowClient({ lessonId, sentenceId }: Props) {
  const lesson = getEssentialLesson(lessonId);
  const sentence = getEssentialSentence(sentenceId);
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [showEn, setShowEn] = useState(false);
  const [heard, setHeard] = useState(false);
  const [spoke, setSpoke] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [applyChoices] = useState(() =>
    sentence ? buildApplyChoices(sentence) : { choices: [], correctEn: "" },
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState<LessonScore | null>(null);
  const listenRef = useRef<ListenControlsHandle | null>(null);
  const page = `/sentences/${lessonId}/${sentenceId}`;

  useEffect(() => {
    const progress = loadSentencesProgress();
    setUnlocked(isEssentialLessonUnlocked(lessonId, progress));
    if (!isSentenceComplete(sentenceId, progress)) {
      const done = progress.sentences[sentenceId]?.stagesDone ?? {};
      setStageIndex(
        Math.max(
          0,
          SENTENCE_STAGES.findIndex((s) => !done[s]),
        ),
      );
    }
    return () => stopSpeaking();
  }, [lessonId, sentenceId]);

  if (!lesson || !sentence || sentence.lessonId !== lessonId || !unlocked) {
    const missing = !lesson || !sentence || sentence.lessonId !== lessonId;
    return (
      <div className="studio-shell">
        <LessonHeader
          backHref="/sentences"
          backLabel="Sentences"
          title={missing ? "We couldn’t find that sentence" : lesson.titleEn}
        />
        {!missing && unlocked === false ? (
          <p className="text-ink/80">This one opens after you finish the lesson before it.</p>
        ) : null}
      </div>
    );
  }

  const stage = SENTENCE_STAGES[stageIndex]!;
  const nativePath = sentenceNativePathForOrder(sentence.order);
  const words = sentence.words.flatMap((w) => (w.kind === "word" ? [w] : []));
  const correct = picked === applyChoices.correctEn;
  const position = lessonSentences(lesson).findIndex((s) => s.id === sentenceId) + 1;

  function advance() {
    stopSpeaking();
    markStageDone(sentenceId, stage, undefined, spoke);
    if (stageIndex + 1 >= SENTENCE_STAGES.length) {
      completeEssentialLesson(lessonId);
      forgetTabPage(page);
      // Stars belong to the whole lesson, so they wait for its other sentences.
      setScore(finishLessonScore(lessonId, lesson!.sentenceIds.length));
    } else {
      setStageIndex(stageIndex + 1);
      setSelected(null);
    }
    window.scrollTo({ top: 0 });
  }

  if (score) {
    const next = nextSentenceInLesson(lessonId, sentenceId);
    const nextLesson = listEssentialLessons().find(
      (l) => l.order === lesson.order + 1 && isEssentialLessonUnlocked(l.id),
    );
    return (
      <div className="studio-shell animate-riseIn">
        <LessonHeader
          backHref={`/sentences/${lessonId}`}
          backLabel={lesson.titleEn}
          title="Sentence done"
          art={false}
        />
        <LessonResult lessonId={lessonId} {...score}>
          <div className="text-center">
            <p className="font-display text-2xl text-ink" lang="vi">
              {sentence.vi}
            </p>
            <p className="mt-1 text-ink/80">{sentence.en}</p>
          </div>
        </LessonResult>
        <LessonAction>
          <Link
            href={
              next
                ? `/sentences/${lessonId}/${next.id}`
                : nextLesson
                  ? `/sentences/${nextLesson.id}`
                  : "/sentences"
            }
            className="teacher-btn-primary w-full text-center"
          >
            {next ? "Next sentence" : nextLesson ? `Next: ${nextLesson.titleEn}` : "See all sentences"}
          </Link>
        </LessonAction>
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <LessonHeader
        backHref={`/sentences/${lessonId}`}
        backLabel={lesson.titleEn}
        title={STAGE_TITLE[stage]}
        step={stageIndex + 1}
        total={SENTENCE_STAGES.length}
      />
      <p className="-mt-2 mb-3 text-sm text-ink/75">
        Sentence {position} of {lesson.sentenceIds.length}
      </p>

      <div className="ami-card px-4 py-5 text-center">
        <p className="font-display text-3xl text-ink" lang="vi">
          {sentence.vi}
        </p>
        {stage !== "apply" ? (
          showEn ? (
            <p className="mt-2 text-ink/80">{sentence.en}</p>
          ) : (
            <button type="button" className="text-link" onClick={() => setShowEn(true)}>
              Show translation
            </button>
          )
        ) : null}
      </div>

      {stage === "look-listen" || stage === "speak" ? (
        <ListenControls
          ref={listenRef}
          className="mt-4 justify-center"
          text={sentence.vi}
          nativePath={nativePath}
          onListened={() => setHeard(true)}
          onContinueWithoutAudio={stage === "look-listen" ? advance : undefined}
        />
      ) : null}

      {stage === "words" ? (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            {words.map((w, i) => (
              <button
                key={`${w.surface}-${i}`}
                type="button"
                lang="vi"
                aria-pressed={selected === i}
                className="answer py-2 text-lg"
                data-answer={selected === i ? "picked" : undefined}
                onClick={() => setSelected(i)}
              >
                {w.surface}
              </button>
            ))}
          </div>
          {selected !== null && words[selected] ? (
            <WordDetail
              key={selected}
              surface={words[selected].surface}
              meaningEn={
                words[selected].packWordId ? (getPackWord(words[selected].packWordId)?.en ?? null) : null
              }
            />
          ) : null}
        </div>
      ) : null}

      {stage === "danh-van" ? (
        <ul className="mt-4 space-y-2">
          {words.map((w, i) => (
            <li
              key={`${w.surface}-${i}`}
              className="flex items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-2 ring-1 ring-rule"
            >
              <span className="text-xl text-ink" lang="vi">
                {w.surface}
              </span>
              <ListenControls text={w.surface} compact />
            </li>
          ))}
        </ul>
      ) : null}

      {stage === "speak" ? (
        <div className="mt-5">
          <SpeakCompareAssess
            itemId={sentence.id}
            expectedText={sentence.vi.replace(/[.…?!]/g, "").trim() || sentence.vi}
            onPracticed={() => setSpoke(true)}
          />
        </div>
      ) : null}

      {stage === "apply" ? (
        <div className="mt-4 grid gap-2" aria-live="polite">
          {applyChoices.choices.map((c) => (
            <button
              key={c}
              type="button"
              className="answer text-left"
              data-answer={picked !== c ? undefined : correct ? "correct" : "wrong"}
              disabled={correct}
              onClick={() => {
                setPicked(c);
                markFirstAnswer(lessonId, sentenceId, c === applyChoices.correctEn);
                playAnswerCue(c === applyChoices.correctEn ? "correct" : "retry");
              }}
            >
              {c}
            </button>
          ))}
          {picked ? (
            <p className="text-sm font-medium text-ink" role="status">
              {correct ? "Correct." : "Not quite. Try again."}
            </p>
          ) : null}
        </div>
      ) : null}

      <LessonAction>
        {stage === "look-listen" && !heard ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => void listenRef.current?.play(false)}
          >
            Listen first
          </button>
        ) : stage === "speak" && !spoke ? (
          <button type="button" className="teacher-btn-secondary w-full" onClick={advance}>
            Skip speaking
          </button>
        ) : (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={stage === "apply" && !correct}
            onClick={advance}
          >
            {stage === "apply" ? "Finish" : "Continue"}
          </button>
        )}
      </LessonAction>
    </div>
  );
}

function WordDetail({ surface, meaningEn }: { surface: string; meaningEn: string | null }) {
  const listenRef = useRef<ListenControlsHandle | null>(null);

  useEffect(() => {
    void listenRef.current?.play(false);
  }, []);

  return (
    <div className="mt-4 rounded-2xl bg-soft px-4 py-3">
      <p className="text-ink">
        <span className="font-display text-xl" lang="vi">
          {surface}
        </span>
        {meaningEn ? <span className="ml-2">{meaningEn}</span> : null}
      </p>
      {!meaningEn ? (
        <p className="text-sm text-ink/75">We don’t have a checked meaning for this word on its own.</p>
      ) : null}
      <ListenControls ref={listenRef} className="mt-2" text={surface} />
    </div>
  );
}
