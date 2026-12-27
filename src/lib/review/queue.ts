/**
 * One Daily Review queue for the whole app.
 * The review screen, Home, Practice, and Đánh Vần all read this module, so a
 * number shown anywhere is the number of items the learner will actually see.
 */

import type { KeyValueStore } from "@/lib/experience/store";
import { getInboxMission } from "@/lib/familyInbox/missions";
import {
  inboxReviewDue,
  loadFamilyInbox,
  markInboxReviewed,
  rescheduleInboxReview,
} from "@/lib/familyInbox/progress";
import {
  getSkill,
  loadPathProgress,
  recordExerciseResult,
  skillsDueForReview,
  type PathProgressState,
} from "@/lib/phonics/learningPath";
import { dueVocab, gradeVocabItem, loadVocab, type SavedVocabItem } from "@/lib/vocab/store";
import {
  dueMasteryWordIds,
  duePackWordIds,
  getPackWord,
  gradePackWord,
  loadMasteryState,
  loadPackProgress,
  recordDailyReviewItem,
  saveMasteryState,
  type MasteryState,
  type PackProgressState,
  type PackWord,
} from "@/lib/vocabulary";
import type { FamilyInboxState } from "@/lib/familyInbox/progress";

/** Longest single sitting. Anything beyond this waits for the next session. */
export const REVIEW_SESSION_LIMIT = 10;
export const REVIEW_SESSION_KEY = "ami-lingua.review-session.v1";

export type ReviewItem =
  | { key: string; kind: "skill"; skillId: string; vi: string; en: string; listenText: string }
  | { key: string; kind: "pack"; word: PackWord; vi: string; en: string; listenText: string }
  | { key: string; kind: "saved"; savedId: string; vi: string; en: string; listenText: string }
  | { key: string; kind: "message"; missionId: string; vi: string; en: string; listenText: string };

export type ReviewGrade = "know" | "again";

export type ReviewSources = {
  path: PathProgressState;
  pack: PackProgressState;
  mastery: MasteryState;
  saved: SavedVocabItem[];
  inbox: FamilyInboxState;
};

export function loadReviewSources(): ReviewSources {
  return {
    path: loadPathProgress(),
    pack: loadPackProgress(),
    mastery: loadMasteryState(),
    saved: loadVocab(),
    inbox: loadFamilyInbox(),
  };
}

const SKILL_LISTEN: Record<string, { vi: string; listenText: string }> = {
  "letter-a": { vi: "a", listenText: "a" },
  "letter-b": { vi: "b", listenText: "bờ" },
  "letter-o": { vi: "o", listenText: "o" },
  "vocab-bo": { vi: "bò", listenText: "bò" },
  "vocab-ba-ma": { vi: "ba", listenText: "ba" },
};

function packItem(word: PackWord): ReviewItem {
  return { key: `pack:${word.id}`, kind: "pack", word, vi: word.vi, en: word.en, listenText: word.vi };
}

function skillItem(skillId: string): ReviewItem {
  const skill = getSkill(skillId);
  const known = SKILL_LISTEN[skillId];
  const labelVi = skill?.labelVi ?? skillId;
  return {
    key: `skill:${skillId}`,
    kind: "skill",
    skillId,
    vi: known?.vi ?? labelVi,
    en: skill?.labelEn ?? skillId,
    listenText: known?.listenText ?? labelVi,
  };
}

/** Rebuild one item from its key. Works after grading, when it is no longer due. */
export function reviewItemFromKey(key: string, sources: ReviewSources): ReviewItem | null {
  const split = key.indexOf(":");
  const kind = key.slice(0, split);
  const id = key.slice(split + 1);
  if (kind === "pack") {
    const word = getPackWord(id);
    return word ? packItem(word) : null;
  }
  if (kind === "skill") return skillItem(id);
  if (kind === "saved") {
    const item = sources.saved.find((v) => v.id === id);
    return item
      ? {
          key,
          kind: "saved",
          savedId: id,
          vi: item.expression,
          en: item.meaningEn,
          listenText: item.expression,
        }
      : null;
  }
  if (kind === "message") {
    const mission = getInboxMission(id);
    return mission
      ? {
          key,
          kind: "message",
          missionId: id,
          vi: mission.incoming.written,
          en: mission.incoming.glossEn,
          listenText: mission.incoming.audio.text,
        }
      : null;
  }
  return null;
}

/**
 * Every item due now, once each. A First 100 word can be due in the pack store,
 * the mastery store, and as a `pack-v-###` path skill; it is one item here.
 */
export function allDueReviewKeys(sources: ReviewSources): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  const add = (key: string) => {
    if (seen.has(key) || !reviewItemFromKey(key, sources)) return;
    seen.add(key);
    keys.push(key);
  };

  for (const skillId of skillsDueForReview(sources.path, Number.MAX_SAFE_INTEGER)) {
    add(skillId.startsWith("pack-v-") ? `pack:${skillId.replace("pack-v-", "v")}` : `skill:${skillId}`);
  }
  for (const id of duePackWordIds(sources.pack)) add(`pack:${id}`);
  for (const id of dueMasteryWordIds(sources.mastery)) add(`pack:${id}`);
  for (const due of inboxReviewDue(sources.inbox)) add(`message:${due.missionId}`);
  for (const item of dueVocab(sources.saved)) add(`saved:${item.id}`);
  return keys;
}

export type ReviewSession = {
  version: 1;
  day: string;
  /** Fixed when the session starts. Never recomputed while it is running. */
  keys: string[];
  doneKeys: string[];
};

function localDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function sessionStore(): KeyValueStore | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readSession(store: KeyValueStore | null): ReviewSession | null {
  try {
    const raw = store?.getItem(REVIEW_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ReviewSession>;
    if (parsed.version !== 1 || typeof parsed.day !== "string") return null;
    if (!Array.isArray(parsed.keys) || !Array.isArray(parsed.doneKeys)) return null;
    return { version: 1, day: parsed.day, keys: parsed.keys, doneKeys: parsed.doneKeys };
  } catch {
    return null;
  }
}

function writeSession(store: KeyValueStore | null, session: ReviewSession): void {
  try {
    store?.setItem(REVIEW_SESSION_KEY, JSON.stringify(session));
  } catch {
    /* The in-memory session still works without storage. */
  }
}

export function remainingReviewKeys(session: ReviewSession): string[] {
  return session.keys.filter((key) => !session.doneKeys.includes(key));
}

/** The unfinished session from today, or a new snapshot. Does not write anything. */
export function currentReviewSession(
  sources: ReviewSources = loadReviewSources(),
  store: KeyValueStore | null = sessionStore(),
): ReviewSession {
  const day = localDay();
  const due = allDueReviewKeys(sources);
  const saved = readSession(store);
  if (saved && saved.day === day && saved.doneKeys.length > 0) {
    const dueNow = new Set(due);
    // Graded elsewhere or deleted since: it no longer needs a turn here.
    const keys = saved.keys.filter((key) => saved.doneKeys.includes(key) || dueNow.has(key));
    const session = { ...saved, keys };
    if (remainingReviewKeys(session).length > 0) return session;
  }
  return { version: 1, day, keys: due.slice(0, REVIEW_SESSION_LIMIT), doneKeys: [] };
}

/** What the learner will see if they tap Review now. Use this for every count. */
export function reviewCount(sources?: ReviewSources): number {
  return remainingReviewKeys(currentReviewSession(sources)).length;
}

export function markReviewed(
  session: ReviewSession,
  key: string,
  store: KeyValueStore | null = sessionStore(),
): ReviewSession {
  if (!session.keys.includes(key) || session.doneKeys.includes(key)) return session;
  const next = { ...session, doneKeys: [...session.doneKeys, key] };
  writeSession(store, next);
  return next;
}

/** Save one self-grade to every store that scheduled the item. */
export function gradeReviewItem(item: ReviewItem, grade: ReviewGrade, store: KeyValueStore): void {
  if (item.kind === "skill") {
    recordExerciseResult(loadPathProgress(), [item.skillId], grade === "know");
    return;
  }
  if (item.kind === "saved") {
    gradeVocabItem(item.savedId, grade);
    return;
  }
  if (item.kind === "message") {
    if (grade === "know") markInboxReviewed(store, item.missionId);
    else rescheduleInboxReview(store, item.missionId);
    return;
  }
  gradePackWord(item.word.id, grade);
  const mastery = loadMasteryState();
  if (dueMasteryWordIds(mastery).includes(item.word.id)) {
    saveMasteryState(recordDailyReviewItem(mastery, item.word.id, grade === "know", "image"));
  }
}

/** Earliest future review day across the stores, for the caught-up message. */
export function nextReviewDay(sources: ReviewSources): string | null {
  const today = localDay();
  const days = [
    ...Object.values(sources.path.skills)
      .filter((s) => s.level !== "mastered")
      .map((s) => s.nextReviewAt),
    ...Object.values(sources.pack.words).map((w) => w.due),
    ...Object.values(sources.mastery.words).map((w) => w.nextReviewAt),
    ...sources.saved.map((v) => v.due),
    ...Object.values(sources.inbox.missions).map((m) => m.reviewDueDate),
  ];
  return (
    days.filter((d): d is string => typeof d === "string" && d > today).sort()[0] ?? null
  );
}
