/**
 * The one ordered learning roadmap.
 * Alphabet → Tones → Đánh Vần → Words → Sentences → Conversations.
 * Reads the existing progress stores. Nothing here writes progress.
 */

import { alphabetOverallProgress, loadAlphabetFoundations, resolveAlphabetContinue } from "@/lib/alphabetFoundations/progress";
import { listAlphabetGroups } from "@/lib/alphabetFoundations/groups";
import { continuePathHref, getPathLesson, loadPathProgress, pathMastery } from "@/lib/phonics/learningPath";
import { isEssentialLessonComplete, isEssentialLessonUnlocked, listEssentialLessons, loadSentencesProgress } from "@/lib/sentences";
import { continueToneHref, loadToneProgress, TONE_CARDS, tonesMasteredCount } from "@/lib/tones";
import { isPackLessonComplete, isPackLessonUnlocked, listPackLessons, loadPackProgress } from "@/lib/vocabulary";

export const ROADMAP_STAGE_IDS = ["alphabet", "tones", "danh_van", "words", "sentences", "conversations"] as const;
export type RoadmapStageId = (typeof ROADMAP_STAGE_IDS)[number];

export type RoadmapStage = {
  id: RoadmapStageId;
  order: number;
  titleEn: string;
  titleVi: string;
  blurbEn: string;
  /** False means there is nothing to open yet, so no link is shown. */
  available: boolean;
  href: string | null;
  nextTitleEn: string | null;
  nextMin: number;
  completed: number;
  total: number;
  unitEn: string;
  done: boolean;
};

export function loadRoadmap(): RoadmapStage[] {
  const alphabet = loadAlphabetFoundations();
  const alphabetProgress = alphabetOverallProgress(alphabet);
  const alphabetNext = resolveAlphabetContinue(alphabet);
  const alphabetGroup = listAlphabetGroups().find((g) => g.id === alphabetNext.groupId);

  const tones = loadToneProgress();
  const tonesDone = tonesMasteredCount(tones);
  const nextTone = TONE_CARDS.find((c) => !tones.lessons[c.id]?.mastered);

  const path = loadPathProgress();
  const pathTotals = pathMastery(path);
  const pathHref = continuePathHref(path);
  const pathLesson = getPathLesson(pathHref.split("/").pop() ?? "");

  const pack = loadPackProgress();
  const packLessons = listPackLessons();
  const packDone = packLessons.filter((l) => isPackLessonComplete(l.id, pack)).length;
  const nextPack = packLessons.find((l) => !isPackLessonComplete(l.id, pack) && isPackLessonUnlocked(l.id, pack));

  const sentences = loadSentencesProgress();
  const sentenceLessons = listEssentialLessons();
  const sentencesDone = sentenceLessons.filter((l) => isEssentialLessonComplete(l.id, sentences)).length;
  const nextSentences = sentenceLessons.find(
    (l) => !isEssentialLessonComplete(l.id, sentences) && isEssentialLessonUnlocked(l.id, sentences),
  );

  const stages: Omit<RoadmapStage, "order" | "done">[] = [
    {
      id: "alphabet",
      titleEn: "Alphabet",
      titleVi: "Bảng chữ cái",
      blurbEn: "29 letters in 7 short groups, with each letter’s name and its reading sound.",
      available: true,
      href: "/alphabet",
      nextTitleEn: alphabetNext.titleEn,
      nextMin: alphabetGroup?.durationMin ?? 3,
      completed: alphabetProgress.completed,
      total: alphabetProgress.total,
      unitEn: "groups",
    },
    {
      id: "tones",
      titleEn: "Tones",
      titleVi: "Dấu thanh",
      blurbEn: "Six tones that change a word’s meaning.",
      available: true,
      href: tonesDone > 0 ? continueToneHref(tones) : "/dau-thanh",
      nextTitleEn: tonesDone === 0 ? "Meet the six tones" : nextTone ? `${nextTone.nameVi} tone` : "Tone check",
      nextMin: 5,
      completed: tonesDone,
      total: TONE_CARDS.length,
      unitEn: "tones",
    },
    {
      id: "danh_van",
      titleEn: "Spelling aloud",
      titleVi: "Đánh Vần",
      blurbEn: "Join sounds to read whole words: bờ + a = ba.",
      available: true,
      href: "/danh-van",
      nextTitleEn: pathLesson?.titleEn ?? null,
      nextMin: pathLesson?.durationMin ?? 3,
      completed: pathTotals.completed,
      total: pathTotals.total,
      unitEn: "lessons",
    },
    {
      id: "words",
      titleEn: "Words",
      titleVi: "Từ vựng",
      blurbEn: "Your first 100 words, with pictures.",
      available: true,
      href: "/vocab/pack",
      nextTitleEn: nextPack?.titleEn ?? null,
      nextMin: 8,
      completed: packDone,
      total: packLessons.length,
      unitEn: "lessons",
    },
    {
      id: "sentences",
      titleEn: "Sentences",
      titleVi: "Câu",
      blurbEn: `${sentenceLessons.length} lessons of useful everyday sentences.`,
      available: true,
      href: "/sentences",
      nextTitleEn: nextSentences?.titleEn ?? null,
      nextMin: 12,
      completed: sentencesDone,
      total: sentenceLessons.length,
      unitEn: "lessons",
    },
    {
      id: "conversations",
      titleEn: "Conversations",
      titleVi: "Hội thoại",
      blurbEn: "Not available yet. For real-life replies now, open Family Inbox.",
      available: false,
      href: null,
      nextTitleEn: null,
      nextMin: 0,
      completed: 0,
      total: 0,
      unitEn: "lessons",
    },
  ];

  return stages.map((stage, i) => ({
    ...stage,
    order: i + 1,
    done: stage.total > 0 && stage.completed >= stage.total,
  }));
}

/** First stage that can be opened and is not finished yet. */
export function nextRoadmapStage(stages: RoadmapStage[] = loadRoadmap()): RoadmapStage | null {
  return stages.find((s) => s.available && !s.done) ?? null;
}
