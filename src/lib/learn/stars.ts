/**
 * Stars for graded lessons. One star for finishing, two for 70% right first time, three for 90%.
 * Only a lesson's first answer to each question counts, and the best result is kept.
 */

const KEY = "ami-lingua.lesson-scores.v1";

export type StarCount = 1 | 2 | 3;

type Draft = {
  /** First answer to each question. */
  answers: Record<string, boolean>;
  /** Started before scores were saved, so the earlier answers are unknown. */
  partial: boolean;
};
type ScoreState = { version: 1; best: Record<string, number>; drafts: Record<string, Draft> };

export type LessonScore = {
  correct: number;
  total: number;
  /** Null when nothing could be scored this time. */
  stars: StarCount | null;
  /** Best result so far. Null when no run was ever scored. */
  best: StarCount | null;
  /** Better than an earlier scored run. */
  improved: boolean;
};

export function fairStars(firstTryRatio: number): StarCount {
  if (firstTryRatio >= 0.9) return 3;
  return firstTryRatio >= 0.7 ? 2 : 1;
}

function load(): ScoreState {
  const empty: ScoreState = { version: 1, best: {}, drafts: {} };
  if (typeof window === "undefined") return empty;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<ScoreState> | null;
    return saved?.version === 1 ? { ...empty, ...saved } : empty;
  } catch {
    return empty;
  }
}

function save(state: ScoreState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* The lesson still works, it just keeps no stars. */
  }
}

/** Call when a lesson opens. A resumed lesson keeps the answers it already has. */
export function startLessonScore(lessonId: string, resumed: boolean) {
  const state = load();
  if (resumed && state.drafts[lessonId]) return;
  save({ ...state, drafts: { ...state.drafts, [lessonId]: { answers: {}, partial: resumed } } });
}

export function markFirstAnswer(lessonId: string, questionId: string, correct: boolean) {
  const state = load();
  const draft = state.drafts[lessonId] ?? { answers: {}, partial: false };
  if (questionId in draft.answers) return;
  save({
    ...state,
    drafts: {
      ...state.drafts,
      [lessonId]: { ...draft, answers: { ...draft.answers, [questionId]: correct } },
    },
  });
}

/**
 * Scores the run and starts afresh. Give `expected` when one lesson spans several pages:
 * nothing is scored, and the answers are kept, until that many questions are answered.
 */
export function finishLessonScore(lessonId: string, expected = 0): LessonScore {
  const state = load();
  const draft = state.drafts[lessonId];
  const answers = Object.values(draft?.answers ?? {});
  const total = answers.length;
  const correct = answers.filter(Boolean).length;
  const before = state.best[lessonId];
  const unscored = {
    correct,
    total,
    stars: null,
    best: before === undefined ? null : fairStars(before),
    improved: false,
  };
  if (draft && total < expected) return unscored;

  const drafts = { ...state.drafts };
  delete drafts[lessonId];
  if (!draft || draft.partial || total === 0) {
    save({ ...state, drafts });
    return unscored;
  }
  const ratio = correct / total;
  const best = Math.max(ratio, before ?? 0);
  save({ ...state, best: { ...state.best, [lessonId]: best }, drafts });
  return {
    correct,
    total,
    stars: fairStars(ratio),
    best: fairStars(best),
    improved: before !== undefined && ratio > before,
  };
}

/** Best saved stars for every scored lesson. */
export function loadLessonStars(): Record<string, StarCount> {
  return Object.fromEntries(Object.entries(load().best).map(([id, ratio]) => [id, fairStars(ratio)]));
}
