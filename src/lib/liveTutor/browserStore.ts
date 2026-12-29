import { currentTrack } from "@/lib/experience/resume";
import { browserStore } from "@/lib/experience/store";
import { mapPositions } from "@/lib/learn/adventureMap";
import { readJourney } from "@/lib/learn/journeyState";
import { ensureVocabSaved, findVocabByExpression } from "@/lib/vocab/store";
import { CORRECTIONS, LEVELS, TUTORS, parseSetup, type CorrectionId, type LevelId, type SessionSetup, type TutorId } from "./catalog";
import { practiceLesson, type PracticeLesson } from "./lessons";
import type { Recap, RecapWord } from "./recap";

const PREFS_KEY = "ami-lingua.live-tutor.v1";
const TRANSCRIPTS_KEY = "ami-lingua.live-tutor-transcripts.v1";
const SETUP_KEY = "ami-lingua.live-tutor-setup.v1";

export type TutorPrefs = { tutor: TutorId; level: LevelId; correction: CorrectionId };

export function loadPrefs(): TutorPrefs {
  let saved: Partial<TutorPrefs> = {};
  try {
    saved = (JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<TutorPrefs>) ?? {};
  } catch {
    /* Defaults below. */
  }
  const heritage = currentTrack(browserStore()) === "family_inbox";
  return {
    tutor: TUTORS.find((t) => t.id === saved.tutor)?.id ?? "female",
    level: LEVELS.find((l) => l.id === saved.level)?.id ?? (heritage ? "heritage" : "beginner"),
    correction: CORRECTIONS.find((c) => c.id === saved.correction)?.id ?? "balanced",
  };
}

export function savePrefs(prefs: TutorPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

/** The chosen conversation for this browser tab. Holds choices only. */
export function holdSetup(setup: SessionSetup) {
  sessionStorage.setItem(SETUP_KEY, JSON.stringify(setup));
}

export function heldSetup(): SessionSetup | null {
  try {
    return parseSetup(JSON.parse(sessionStorage.getItem(SETUP_KEY) ?? "null"));
  } catch {
    return null;
  }
}

// The recap stays in memory, so a transcript is never written unless the learner saves it.
let latest: Recap | null = null;
export const holdRecap = (recap: Recap | null) => void (latest = recap);
export const heldRecap = () => latest;

export type SavedTranscript = { id: string; savedAt: string; title: string; lines: { who: "tutor" | "learner"; text: string }[] };

export function loadTranscripts(): SavedTranscript[] {
  try {
    const list = JSON.parse(localStorage.getItem(TRANSCRIPTS_KEY) ?? "[]") as SavedTranscript[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveTranscript(title: string, lines: Recap["transcript"]): SavedTranscript {
  const entry = {
    id: `t${Date.now()}`,
    savedAt: new Date().toISOString(),
    title,
    lines: lines.map(({ who, text }) => ({ who, text })),
  };
  localStorage.setItem(TRANSCRIPTS_KEY, JSON.stringify([entry, ...loadTranscripts()].slice(0, 20)));
  return entry;
}

export function deleteTranscript(id: string): SavedTranscript[] {
  const rest = loadTranscripts().filter((t) => t.id !== id);
  if (rest.length) localStorage.setItem(TRANSCRIPTS_KEY, JSON.stringify(rest));
  else localStorage.removeItem(TRANSCRIPTS_KEY);
  return rest;
}

/** Finished lessons on the journey that have words to practice. */
export function completedLessons(): PracticeLesson[] {
  return mapPositions(readJourney().chapters)
    .filter((p) => p.checkpoint.state === "completed")
    .flatMap((p) => practiceLesson(p.checkpoint.id) ?? [])
    .reverse();
}

export function saveTutorWord(word: RecapWord, setup: SessionSetup) {
  if (findVocabByExpression(word.vi)) return;
  ensureVocabSaved({
    expression: word.vi,
    meaningEn: word.en,
    originalSentence: word.example,
    sourceLessonId: `live-tutor:${setup.lessonId ?? setup.scenario}`,
  });
}
