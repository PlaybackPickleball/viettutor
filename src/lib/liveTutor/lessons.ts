import { getJourneyUnit } from "@/lib/journey/catalog";
import { levelContents } from "@/lib/learn/levelContents";
import { listEssentialLessons, listEssentialSentences, sentenceNativePathForId } from "@/lib/sentences";
import { listPackLessons, listPackWords, vocabNativePathForWord } from "@/lib/vocabulary";
import type { Phrase } from "./catalog";

export type PracticeLesson = { id: string; title: string; items: Phrase[] };

export const MAX_LESSON_ITEMS = 10;

/** Words and sentence lessons only. Letter and tone drills have nothing to converse with. */
export function practiceLessons(): PracticeLesson[] {
  const units = [
    ...listPackLessons(),
    ...listEssentialLessons(),
    // u1-l03 and u1-l04 teach one sound with a single word.
    ...(getJourneyUnit("u1")?.lessons ?? []).filter((l) => l.id !== "u1-l03" && l.id !== "u1-l04"),
  ];
  return units.flatMap((unit) => {
    const items = levelContents(unit.id)
      .items.filter((i) => i.en && i.vi.trim().length > 1)
      .slice(0, MAX_LESSON_ITEMS)
      .map((i) => ({ vi: i.vi.normalize("NFC"), en: i.en! }));
    return items.length ? [{ id: unit.id, title: unit.titleEn, items }] : [];
  });
}

let cached: Map<string, PracticeLesson> | undefined;

export function practiceLesson(id: string | undefined | null): PracticeLesson | undefined {
  if (!id) return undefined;
  cached ??= new Map(practiceLessons().map((l) => [l.id, l]));
  return cached.get(id);
}

export function phraseKey(text: string): string {
  return text
    .normalize("NFC")
    .toLocaleLowerCase("vi")
    .replace(/[.,!?…]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type CourseEntry = Phrase & { nativePath: string | null; reviewed: boolean };

let course: Map<string, CourseEntry> | undefined;

/** Course vocabulary, so a suggestion that matches it can use the course’s meaning and recording. */
export function courseEntry(vi: string): CourseEntry | undefined {
  if (!course) {
    course = new Map();
    for (const w of listPackWords()) {
      course.set(phraseKey(w.vi), { vi: w.vi, en: w.en, nativePath: vocabNativePathForWord(w), reviewed: false });
    }
    for (const s of listEssentialSentences()) {
      course.set(phraseKey(s.vi), {
        vi: s.vi,
        en: s.en,
        nativePath: sentenceNativePathForId(s.id),
        reviewed: s.contentStatus === "approved",
      });
    }
  }
  return course.get(phraseKey(vi));
}
