"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { StampEarned } from "@/components/learn/StampEarned";
import { LessonAction } from "@/components/lesson/LessonAction";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { ListenControls } from "@/components/ListenControls";
import { KeyboardSetupLink } from "@/components/keyboard/KeyboardSetupLink";
import { markJourneyLessonComplete } from "@/lib/journey";
import { forgetTabPage } from "@/lib/nav/memory";
import { playAnswerCue } from "@/lib/sfx";
import {
  completePackLesson,
  getPackLesson,
  getPackWord,
  isPackLessonComplete,
  listPackLessons,
  isPackLessonUnlocked,
  loadPackProgress,
  packImageUrl,
  packLessonWordIds,
  vocabNativePathForWord,
} from "@/lib/vocabulary";
import {
  buildLessonQuiz,
  completeLessonWithQuiz,
  gradeTypedVi,
  introduceWords,
  loadMasteryState,
  saveMasteryState,
  scoreQuiz,
  type QuizQuestion,
  type QuizResult,
} from "@/lib/vocabulary/mastery";

type Props = { lessonId: string };

export function VocabQuizClient({ lessonId }: Props) {
  const lesson = getPackLesson(lessonId);
  const unlocked = useMemo(() => isPackLessonUnlocked(lessonId, loadPackProgress()), [lessonId]);
  const questions = useMemo(() => buildLessonQuiz(lessonId), [lessonId]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<QuizResult["answers"]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [typed, setTyped] = useState("");
  const [typeHint, setTypeHint] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{ correct: boolean; picked: string } | null>(null);
  const inputId = useId();

  if (!lesson || !unlocked) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader
          backHref="/vocab/pack"
          backLabel="Words"
          title={lesson ? lesson.titleEn : "We couldn’t find that lesson"}
        />
        {lesson ? <p className="text-ink/80">This one opens after you finish the lesson before it.</p> : null}
      </div>
    );
  }

  function finish(all: QuizResult["answers"]) {
    const scored = scoreQuiz(lessonId, all);
    let state = loadMasteryState();
    state = introduceWords(state, packLessonWordIds(lesson!));
    state = completeLessonWithQuiz(state, scored);
    saveMasteryState(state);
    forgetTabPage(`/vocab/pack/${lessonId}/quiz`);
    if (scored.passed) {
      completePackLesson(lessonId);
      markJourneyLessonComplete(lessonId);
    }
    setResult(scored);
    window.scrollTo({ top: 0 });
  }

  function settle(q: QuizQuestion, picked: string, correct: boolean) {
    if (answer) return;
    setAnswer({ correct, picked });
    setTypeHint(null);
    playAnswerCue(correct ? "correct" : "retry");
    setAnswers([...answers, { questionId: q.id, vocabularyId: q.vocabularyId, correct, kind: q.kind }]);
  }

  /** Also used to pass over a question whose audio failed. That one is not graded. */
  function goNext() {
    setAnswer(null);
    setTyped("");
    setTypeHint(null);
    if (index + 1 >= questions.length) finish(answers);
    else setIndex(index + 1);
  }

  function checkTyped(q: QuizQuestion) {
    const grade = gradeTypedVi(typed, q.correctVi);
    if (!grade.ok && grade.reason === "wrong_diacritics") {
      setTypeHint(grade.hint);
      return;
    }
    settle(q, typed, grade.ok);
  }

  if (result) {
    const pack = loadPackProgress();
    const next = listPackLessons().find(
      (l) => !isPackLessonComplete(l.id, pack) && isPackLessonUnlocked(l.id, pack),
    );
    return (
      <div className="studio-shell scene-wash animate-riseIn">
        <LessonHeader
          backHref="/vocab/pack"
          backLabel="Words"
          title={result.passed ? "You know these words" : "Good practice"}
        />
        <p className="text-ink/80">
          {result.total === 0
            ? "Nothing was graded this time."
            : `${result.correct} of ${result.total} correct.`}{" "}
          {result.passed ? "They’ll come back in Review." : "Get 8 in 10 right to open the next lesson."}
        </p>
        <StampEarned />
        <LessonAction>
          {result.passed ? (
            <Link
              href={next ? `/vocab/pack/${next.id}` : "/sentences"}
              className="teacher-btn-primary w-full text-center"
            >
              {next ? `Next: ${next.titleEn}` : "Next: Sentences"}
            </Link>
          ) : (
            <Link href={`/vocab/pack/${lessonId}`} className="teacher-btn-primary w-full text-center">
              Look at the words again
            </Link>
          )}
        </LessonAction>
      </div>
    );
  }

  const q = questions[index];
  if (!q) {
    return (
      <div className="studio-shell scene-wash">
        <LessonHeader backHref="/vocab/pack" backLabel="Words" title={lesson.titleEn} />
        <p className="text-ink/80">There’s no quiz for this lesson yet.</p>
      </div>
    );
  }

  const word = getPackWord(q.vocabularyId);

  return (
    <div className="studio-shell scene-wash">
      <LessonHeader
        backHref={`/vocab/pack/${lessonId}`}
        backLabel="Cards"
        title={`Quiz: ${lesson.titleEn}`}
        step={index + 1}
        total={questions.length}
      />

      <section key={q.id} aria-live="polite">
        <h2 className="font-display text-lg text-ink">{q.promptEn}</h2>

        {q.kind === "image" && word ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={packImageUrl(word)}
            alt=""
            width={1254}
            height={1254}
            className="mx-auto mt-3 aspect-square w-full max-w-[13rem] rounded-2xl bg-paper object-contain p-2"
          />
        ) : null}

        {q.kind === "listening" && word ? (
          <ListenControls
            className="mt-3"
            text={word.vi}
            nativePath={vocabNativePathForWord(word)}
            onContinueWithoutAudio={answer ? undefined : goNext}
          />
        ) : null}

        {q.kind === "typing" ? (
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={inputId} className="text-sm text-ink/80">
                Vietnamese spelling
              </label>
              <KeyboardSetupLink />
            </div>
            <input
              id={inputId}
              className="mt-2 w-full rounded-2xl border border-[#e8d9c8] bg-paper px-4 py-3 text-lg text-ink"
              lang="vi"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={typed}
              disabled={Boolean(answer)}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && typed.trim() && !answer) checkTyped(q);
              }}
              placeholder="Type here…"
            />
            {typeHint ? (
              <p className="mt-2 text-sm text-ink/80" role="status">
                {typeHint}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 grid gap-2">
            {q.choices.map((c) => (
              <button
                key={c}
                type="button"
                className={`rounded-2xl bg-paper px-4 py-3 text-left text-lg text-ink ring-1 ${
                  answer && c === q.correctVi
                    ? "ring-2 ring-coral-deep"
                    : answer?.picked === c
                      ? "ring-2 ring-ink/40"
                      : "ring-[#e8d9c8]"
                }`}
                lang="vi"
                disabled={Boolean(answer)}
                onClick={() => settle(q, c, c === q.correctVi)}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        {answer ? (
          <p className="mt-3 rounded-2xl bg-soft px-4 py-3 text-sm font-medium text-ink" role="status">
            {answer.correct ? "Correct." : "Not quite."} <span lang="vi">{q.correctVi}</span>
            {word ? ` means “${word.en}”.` : ""}
          </p>
        ) : null}
      </section>

      <LessonAction>
        {q.kind === "typing" && !answer ? (
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!typed.trim()}
            onClick={() => checkTyped(q)}
          >
            Check
          </button>
        ) : (
          <button type="button" className="teacher-btn-primary w-full" disabled={!answer} onClick={goNext}>
            {index + 1 >= questions.length ? "Finish" : "Next"}
          </button>
        )}
      </LessonAction>
    </div>
  );
}
