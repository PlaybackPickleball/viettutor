"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ListenControls } from "@/components/ListenControls";
import { SyllableBuilder } from "@/components/phonics/SyllableBuilder";
import { ToneFamilyBoard } from "@/components/phonics/ToneFamilyBoard";
import { LocalMicRecorder } from "@/components/LocalMicRecorder";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import {
  getNextPhonicsLesson,
  getPhonicsLesson,
  isLessonComplete,
  isLessonUnlocked,
  loadPhonicsProgress,
  markLessonAttempted,
  markLessonComplete,
  type PhonicsLesson,
  type PhonicsProgressState,
} from "@/lib/phonics";
import { WordGloss } from "@/components/phonics/WordGloss";
import { resolveWordArt } from "@/lib/phonics/wordArt";

export function PhonicsLessonClient({ lesson }: { lesson: PhonicsLesson }) {
  const [progress, setProgress] = useState<PhonicsProgressState | null>(null);
  const [ready, setReady] = useState(false);
  /** Moved on after an audio failure. The lesson stays unfinished. */
  const [skipped, setSkipped] = useState(false);
  usePracticeClock(true);

  useEffect(() => {
    setProgress(loadPhonicsProgress());
    setReady(false);
    setSkipped(false);
  }, [lesson.id]);

  const next = getNextPhonicsLesson(lesson.id);
  const done = progress ? isLessonComplete(progress, lesson.id) : false;
  const unlocked = progress ? isLessonUnlocked(progress, lesson.id) : lesson.order <= 1;

  const reviewLessons = useMemo(() => {
    if (!lesson.reviewOf?.length) return [];
    return lesson.reviewOf.map((id) => getPhonicsLesson(id)).filter((l): l is PhonicsLesson => Boolean(l));
  }, [lesson.reviewOf]);

  function attempt() {
    setProgress(markLessonAttempted(loadPhonicsProgress(), lesson.id));
  }

  function skipAudio() {
    setSkipped(true);
  }

  function complete() {
    setProgress(markLessonComplete(loadPhonicsProgress(), lesson.id));
  }

  if (!progress) {
    return (
      <div className="studio-shell scene-wash">
        <p className="mt-10 text-ink/75">Loading lesson…</p>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader backHref="/danh-van" backLabel="Đánh Vần" title="This lesson opens later" />
        <p className="text-ink/80">Finish the lesson before it first.</p>
        <Link href="/danh-van" className="teacher-btn-primary mt-6 w-full text-center">
          Back to Đánh Vần
        </Link>
      </div>
    );
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <LessonHeader
        backHref="/danh-van"
        backLabel="Đánh Vần"
        title={lesson.titleEn}
        titleVi={lesson.titleVi}
      />

      <p className="mb-2 text-base text-ink/75">{lesson.explanationEn}</p>
      <p className="mb-2 text-sm text-ink/75" lang="vi">
        {lesson.explanationVi}
      </p>
      {lesson.meaningEn && lesson.kind !== "build" ? (
        resolveWordArt(lesson.target) ? (
          <WordGloss
            vi={lesson.target}
            en={lesson.meaningEn}
            size="md"
            stacked={false}
            className="mb-6"
            viClassName="font-hand text-lg text-ink"
            enClassName="text-sm leading-snug text-ink/75"
          />
        ) : (
          <p className="mb-6 text-sm leading-snug text-ink/75" lang="en">
            {lesson.target ? (
              <>
                <span className="font-hand text-lg text-ink" lang="vi">
                  {lesson.target}
                </span>
                <span className="mx-1.5 text-ink/75">·</span>
              </>
            ) : null}
            {lesson.meaningEn}
          </p>
        )
      ) : (
        <div className="mb-6" />
      )}

      {lesson.kind === "build" && lesson.steps ? (
        <SyllableBuilder
          steps={lesson.steps}
          target={lesson.target}
          meaningEn={lesson.meaningEn}
          onAttempt={attempt}
          onComplete={() => setReady(true)}
          onContinueWithoutAudio={skipAudio}
        />
      ) : null}

      {(lesson.kind === "tone-family" || lesson.kind === "listen-tone") && lesson.toneFamily ? (
        <>
          <ToneFamilyBoard
            cards={lesson.toneFamily}
            onAttempt={attempt}
            onHeardAll={lesson.kind === "listen-tone" ? undefined : () => setReady(true)}
            onContinueWithoutAudio={skipAudio}
          />
          {lesson.kind === "listen-tone" ? (
            <ToneQuiz
              cards={lesson.toneFamily}
              onAttempt={attempt}
              onSolved={() => setReady(true)}
              onContinueWithoutAudio={skipAudio}
            />
          ) : null}
        </>
      ) : null}

      {lesson.kind === "recognition" && lesson.steps ? (
        <RecognitionDrill
          steps={lesson.steps}
          options={lesson.options ?? []}
          onAttempt={attempt}
          onSolved={() => setReady(true)}
          onContinueWithoutAudio={skipAudio}
        />
      ) : null}

      {lesson.kind === "read" && lesson.readWords ? (
        <ReadWords
          words={lesson.readWords}
          onAttempt={attempt}
          onHeardAll={() => setReady(true)}
          onContinueWithoutAudio={skipAudio}
        />
      ) : null}

      {(lesson.kind === "free-build" || lesson.kind === "review") && reviewLessons.length ? (
        <div className="space-y-3">
          <p className="text-sm text-ink/75">Open any lesson you want to go over again.</p>
          <ul className="space-y-2">
            {reviewLessons.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/danh-van/lesson/${item.id}`}
                  className="ami-card flex items-center justify-between px-4 py-3 transition hover:bg-paper"
                  onClick={attempt}
                >
                  <span>
                    <span className="font-medium text-ink">{item.titleEn}</span>
                    <span className="mt-0.5 block text-xs text-ink/75" lang="vi">
                      {item.titleVi}
                    </span>
                    {item.meaningEn ? (
                      <span className="mt-0.5 block text-xs text-ink/75" lang="en">
                        {item.target ? `${item.target} · ` : ""}
                        {item.meaningEn}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-coral-ink">→</span>
                </Link>
              </li>
            ))}
          </ul>
          <button type="button" className="teacher-btn-secondary w-full" onClick={() => setReady(true)}>
            I’ve reviewed these
          </button>
        </div>
      ) : null}

      <LessonAction>
        {done ? (
          <>
            <p className="text-center text-sm text-ink/80" role="status">
              Lesson done.
            </p>
            <Link
              href={next ? `/danh-van/lesson/${next.id}` : "/danh-van"}
              className="teacher-btn-primary w-full text-center"
            >
              {next ? `Next: ${next.titleEn}` : "Back to Đánh Vần"}
            </Link>
          </>
        ) : skipped && !ready ? (
          <>
            <p className="text-center text-sm text-ink/80" role="status">
              The sound didn’t play, so this lesson isn’t marked as done. You can come back to it.
            </p>
            <Link href="/danh-van" className="teacher-btn-primary w-full text-center">
              Continue
            </Link>
          </>
        ) : (
          <button type="button" className="teacher-btn-primary w-full" disabled={!ready} onClick={complete}>
            Finish lesson
          </button>
        )}
      </LessonAction>
    </div>
  );
}

function pickOther<T>(items: T[], current?: T): T {
  const others = items.length > 1 ? items.filter((item) => item !== current) : items;
  return others[Math.floor(Math.random() * others.length)] ?? items[0]!;
}

function RecognitionDrill({
  steps,
  options,
  onAttempt,
  onSolved,
  onContinueWithoutAudio,
}: {
  steps: NonNullable<PhonicsLesson["steps"]>;
  options: string[];
  onAttempt: () => void;
  onSolved: () => void;
  onContinueWithoutAudio: () => void;
}) {
  const [prompt, setPrompt] = useState(steps[0]!);
  const [selected, setSelected] = useState<string | null>(null);
  const solved = selected === prompt.display;

  useEffect(() => setPrompt(pickOther(steps)), [steps]);

  function choose(opt: string) {
    if (solved) return;
    onAttempt();
    setSelected(opt);
    if (opt === prompt.display) onSolved();
  }

  return (
    <div className="space-y-4">
      <p className="font-medium text-ink">Which letters make this sound?</p>
      <ListenControls
        key={prompt.display}
        text={prompt.utterance}
        onListened={onAttempt}
        onContinueWithoutAudio={onContinueWithoutAudio}
      />
      <div className="grid grid-cols-4 gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            aria-pressed={selected === opt}
            className={`ami-card flex flex-col items-center py-3 ${selected === opt ? "bg-coral/15 ring-2 ring-coral" : ""}`}
            onClick={() => choose(opt)}
          >
            <span className="font-hand text-3xl text-ink" lang="vi">
              {opt}
            </span>
          </button>
        ))}
      </div>
      {selected ? (
        <p className="text-ink/80" role="status">
          {solved ? `Correct. That was ${prompt.display}.` : "Not that one. Listen again and try another."}
        </p>
      ) : null}
      {solved ? (
        <button
          type="button"
          className="text-link"
          onClick={() => {
            setPrompt(pickOther(steps, prompt));
            setSelected(null);
          }}
        >
          Try another sound
        </button>
      ) : null}
    </div>
  );
}

function ToneQuiz({
  cards,
  onAttempt,
  onSolved,
  onContinueWithoutAudio,
}: {
  cards: NonNullable<PhonicsLesson["toneFamily"]>;
  onAttempt: () => void;
  onSolved: () => void;
  onContinueWithoutAudio: () => void;
}) {
  const [answer, setAnswer] = useState(cards[0]!);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const solved = selectedId === answer.id;

  useEffect(() => setAnswer(pickOther(cards)), [cards]);

  return (
    <div className="ami-card mt-6 space-y-3 px-4 py-4">
      <p className="font-medium text-ink">Which tone do you hear?</p>
      <ListenControls
        key={answer.id}
        text={answer.utterance}
        onListened={onAttempt}
        onContinueWithoutAudio={onContinueWithoutAudio}
      />
      <div className="grid grid-cols-3 gap-2">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            aria-pressed={selectedId === card.id}
            className={`rounded-2xl py-3 text-sm ${
              selectedId === card.id ? "bg-coral/15 ring-2 ring-coral" : "bg-soft"
            }`}
            onClick={() => {
              if (solved) return;
              onAttempt();
              setSelectedId(card.id);
              if (card.id === answer.id) onSolved();
            }}
          >
            {card.nameVi}
          </button>
        ))}
      </div>
      {selectedId ? (
        <p className="text-ink/80" role="status">
          {solved
            ? `Correct. That was ${answer.nameVi}, as in ${answer.written}.`
            : "Not that one. Listen again and try another."}
        </p>
      ) : null}
      {solved ? (
        <button
          type="button"
          className="text-link"
          onClick={() => {
            setAnswer(pickOther(cards, answer));
            setSelectedId(null);
          }}
        >
          Try another tone
        </button>
      ) : null}
    </div>
  );
}

function ReadWords({
  words,
  onAttempt,
  onHeardAll,
  onContinueWithoutAudio,
}: {
  words: NonNullable<PhonicsLesson["readWords"]>;
  onAttempt: () => void;
  onHeardAll: () => void;
  onContinueWithoutAudio: () => void;
}) {
  const [heard, setHeard] = useState<Record<string, boolean>>({});

  function onHeard(vi: string) {
    onAttempt();
    const next = { ...heard, [vi]: true };
    setHeard(next);
    if (words.every((w) => next[w.vi])) onHeardAll();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink/80">Read each word aloud, then listen to check.</p>
      <ul className="space-y-2">
        {words.map((w) => (
          <li
            key={w.vi}
            className={`ami-card flex items-center justify-between gap-3 px-4 py-3 ${
              heard[w.vi] ? "ring-1 ring-coral/35" : ""
            }`}
          >
            {resolveWordArt(w.vi) ? (
              <WordGloss
                vi={w.vi}
                en={w.en}
                size="sm"
                stacked={false}
                viClassName="font-hand text-3xl text-ink"
                enClassName="mt-1 text-sm leading-snug text-ink/75"
              />
            ) : (
              <span>
                <span className="font-hand text-3xl text-ink" lang="vi">
                  {w.vi}
                </span>
                <span className="mt-1 block text-sm leading-snug text-ink/75">{w.en}</span>
              </span>
            )}
            <ListenControls
              text={w.vi}
              compact
              onListened={() => onHeard(w.vi)}
              onContinueWithoutAudio={onContinueWithoutAudio}
            />
          </li>
        ))}
      </ul>
      <LocalMicRecorder label="Record yourself reading (optional)" />
    </div>
  );
}
