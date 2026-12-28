import { getAlphabetGroup } from "@/lib/alphabetFoundations/groups";
import { getUnit1Lesson } from "@/lib/journey";
import { SAIGON_CAFE_LESSON_ID } from "@/lib/journey/saigonCafeXinChao";
import { getPathLesson, type LearningLesson } from "@/lib/phonics/learningPath";
import { getEssentialLesson, lessonSentences } from "@/lib/sentences";
import { TONE_CARDS, TONE_CHAPTERS } from "@/lib/tones";
import { listPackLessons, packLessonWords } from "@/lib/vocabulary";

export type LevelItem = { vi: string; en?: string };
export type LevelContents = { note: string | null; items: LevelItem[] };

const TONE_CHECK_ID = "u2-l08";

/** Lesson glosses carry teacher tags such as "(training · context)", which mean nothing to a learner. */
function meaning(written: string, gloss: string | undefined): string | undefined {
  const tone = TONE_CARDS.find((c) => c.written === written);
  if (tone) return tone.meaningEn;
  const plain = gloss
    ?.replace(/\s*\([^)]*(training|context|level)[^)]*\)/g, "")
    .replace(/\s*\/\s*training$/, "")
    .trim();
  return !plain || /^(training|teaching|practice syllable)/.test(plain) ? undefined : plain;
}

function writtenIn(lesson: LearningLesson): LevelItem[] {
  const items = new Map<string, LevelItem>();
  for (const { targetWritten, targetGlossEn } of lesson.exercises) {
    if (!targetWritten) continue;
    const key = targetWritten.replace(/[.?!…]+$/, "");
    const known = items.get(key);
    items.set(key, known ?? { vi: targetWritten, en: meaning(targetWritten, targetGlossEn) });
  }
  return [...items.values()];
}

/** What a level teaches, read from the lesson itself. Empty when the lesson has no list to show. */
export function levelContents(levelId: string): LevelContents {
  const group = getAlphabetGroup(levelId);
  if (group) return { note: group.focusEn, items: group.letters.map((vi) => ({ vi })) };

  if (levelId === TONE_CHECK_ID) {
    return {
      note: "Tell all six tones apart.",
      items: TONE_CARDS.map((c) => ({ vi: c.written, en: c.nameVi })),
    };
  }
  const tone = TONE_CARDS.find((c) => c.journeyLessonId === levelId);
  if (tone) return { note: tone.voiceCueEn, items: [{ vi: tone.written, en: tone.meaningEn }] };
  const toneChapter = TONE_CHAPTERS.find((c) => `tones-${c.id}` === levelId);
  if (toneChapter) return { note: toneChapter.blurbEn, items: [] };

  const pack = listPackLessons().find((l) => l.id === levelId);
  if (pack) return { note: null, items: packLessonWords(pack).neu.map(({ vi, en }) => ({ vi, en })) };

  const sentences = getEssentialLesson(levelId);
  if (sentences) return { note: null, items: lessonSentences(sentences).map(({ vi, en }) => ({ vi, en })) };

  if (levelId === SAIGON_CAFE_LESSON_ID) return { note: null, items: [{ vi: "Xin chào", en: "hello" }] };
  const lesson = getPathLesson(levelId) ?? getUnit1Lesson(levelId);
  return { note: null, items: lesson ? writtenIn(lesson) : [] };
}
