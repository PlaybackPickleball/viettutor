/**
 * The adventure map: six places over the existing curriculum.
 * Reads the lesson progress stores and their own unlock rules. Nothing here writes progress.
 */

import { listAlphabetGroups } from "@/lib/alphabetFoundations/groups";
import { isAlphabetGroupUnlocked, loadAlphabetFoundations } from "@/lib/alphabetFoundations/progress";
import { getJourneyUnit, journeyLessonStatus, listKaraokeCurriculumHooks } from "@/lib/journey";
import {
  APPROVED_KARAOKE_LINE_TOTALS,
  isApprovedKaraokeSongId,
  type ApprovedKaraokeSongId,
} from "@/lib/karaoke/approvedIds";
import {
  getWorldLessons,
  isChallengeLesson,
  isPathLessonComplete,
  isPathLessonUnlocked,
  LEARNING_WORLDS,
  loadPathProgress,
} from "@/lib/phonics/learningPath";
import { fairStars, loadLessonStars } from "@/lib/learn/stars";
import {
  isEssentialLessonComplete,
  isEssentialLessonUnlocked,
  listEssentialLessons,
  loadSentencesProgress,
} from "@/lib/sentences";
import { getLearnLyricsProgress } from "@/lib/sing/learnLyrics/progress";
import {
  allTonesMastered,
  loadToneProgress,
  TONE_CARDS,
  TONE_CHAPTERS,
  type ToneChapterId,
} from "@/lib/tones";
import {
  isPackLessonComplete,
  isPackLessonUnlocked,
  listPackLessons,
  loadPackProgress,
  packLessonWords,
} from "@/lib/vocabulary";

export const CHAPTER_IDS = ["home", "lotus", "market", "cafe", "saigon", "karaoke"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

export type CheckpointState = "completed" | "current" | "available" | "locked" | "coming_soon";

export type Checkpoint = {
  /** The lesson id in its own curriculum. */
  id: string;
  /** Position in the chapter. Null for content that is not built yet. */
  number: number | null;
  kind: "lesson" | "quiz";
  titleEn: string;
  detail: string | null;
  minutes: number;
  /** Null when there is nothing to open. */
  href: string | null;
  state: CheckpointState;
  lockedReason: string | null;
  /** Saved result out of three. Null when unfinished or when this kind of lesson keeps no stars. */
  stars: number | null;
};

export type MapSection = {
  id: string;
  /** Null when the chapter has a single section. */
  titleEn: string | null;
  checkpoints: Checkpoint[];
  completed: number;
  total: number;
};

export type Chapter = {
  id: ChapterId;
  order: number;
  placeEn: string;
  placeVi: string;
  subjectEn: string;
  /** Short subject for the map label. */
  tagEn: string;
  blurbEn: string;
  /** Extra practice for this chapter that is not a checkpoint. */
  more: { href: string; label: string } | null;
  sections: MapSection[];
  completed: number;
  total: number;
  remaining: number;
  done: boolean;
};

type Draft = {
  id: string;
  titleEn: string;
  minutes: number;
  href: string | null;
  done: boolean;
  open: boolean;
  detail?: string;
  kind?: "quiz";
  /** Does not hold up the next lesson although it is not finished. */
  cleared?: boolean;
  lockedReason?: string;
  comingSoon?: boolean;
  /** From the lesson's own store. Others come from the shared lesson scores. */
  stars?: number;
};
type DraftSection = { id: string; titleEn?: string; items: Draft[] };
type ChapterInfo = Pick<Chapter, "id" | "placeEn" | "placeVi" | "subjectEn" | "tagEn" | "blurbEn" | "more">;

function assemble(info: ChapterInfo, order: number, drafts: DraftSection[]): Chapter {
  const scored = loadLessonStars();
  let number = 0;
  let blocker: number | null = null;
  const sections = drafts.map(({ id, titleEn, items }): MapSection => {
    const checkpoints = items.map((d): Checkpoint => {
      const base = {
        id: d.id,
        kind: d.kind ?? "lesson",
        titleEn: d.titleEn,
        detail: d.detail ?? null,
        stars: d.done ? d.stars || scored[d.id] || null : null,
      } as const;
      if (d.comingSoon) {
        return { ...base, number: null, minutes: 0, href: null, state: "coming_soon", lockedReason: null };
      }
      number += 1;
      const state = d.done ? "completed" : d.open ? "available" : "locked";
      const lockedReason =
        state === "locked" ? (d.lockedReason ?? `Finish lesson ${blocker ?? number - 1} first`) : null;
      if (!d.done && !d.cleared) blocker = number;
      return {
        ...base,
        number,
        minutes: d.minutes,
        href: state === "locked" ? null : d.href,
        state,
        lockedReason,
      };
    });
    const real = checkpoints.filter((c) => c.state !== "coming_soon");
    return {
      id,
      titleEn: titleEn ?? null,
      checkpoints,
      completed: real.filter((c) => c.state === "completed").length,
      total: real.length,
    };
  });
  const completed = sections.reduce((n, s) => n + s.completed, 0);
  const total = sections.reduce((n, s) => n + s.total, 0);
  return {
    ...info,
    order,
    sections,
    completed,
    total,
    remaining: total - completed,
    done: total > 0 && completed === total,
  };
}

function alphabetSections(): DraftSection[] {
  const state = loadAlphabetFoundations();
  const familiar = state.placement?.familiarGroupIds ?? [];
  return [
    {
      id: "alphabet",
      items: listAlphabetGroups().map((g) => ({
        id: g.id,
        titleEn: g.titleEn,
        detail: familiar.includes(g.id) ? "You already know this one" : undefined,
        minutes: g.durationMin,
        href: `/alphabet/g/${g.id}`,
        done: Boolean(state.groups[g.id]?.completed),
        open: isAlphabetGroupUnlocked(g.id, state),
        cleared: familiar.includes(g.id),
      })),
    },
  ];
}

function toneSections(): DraftSection[] {
  const state = loadToneProgress();
  const chapter = (id: ToneChapterId, done = Boolean(state.chaptersDone[id])): Draft => ({
    id: `tones-${id}`,
    titleEn: TONE_CHAPTERS.find((c) => c.id === id)!.titleEn,
    minutes: 3,
    href: `/dau-thanh?chapter=${id}`,
    done,
    open: true,
  });
  return [
    {
      id: "tones",
      items: [
        chapter("intro", Boolean(state.chaptersDone.intro) || state.fundamentalsDone),
        chapter("pitch"),
        ...TONE_CARDS.map((c) => ({
          id: c.journeyLessonId,
          titleEn: `${c.nameVi} tone`,
          detail: c.written,
          minutes: 5,
          href: `/dau-thanh/${c.id}`,
          done: Boolean(state.lessons[c.id]?.mastered),
          stars: fairStars(state.lessons[c.id]?.bestQuizRatio ?? 0),
          open: true,
        })),
        chapter("regional"),
        chapter("diacritics"),
        {
          id: "u2-l08",
          kind: "quiz",
          titleEn: "Tone check",
          minutes: 5,
          href: "/dau-thanh/mastery",
          done: state.masteryTest.passed,
          stars: fairStars(state.masteryTest.bestRatio),
          open: allTonesMastered(state),
          lockedReason: "Learn all six tones first",
        },
      ],
    },
  ];
}

function danhVanSections(): DraftSection[] {
  const state = loadPathProgress();
  return LEARNING_WORLDS.filter((w) => w.playable).map((world) => ({
    id: world.id,
    titleEn: world.titleEn,
    items: getWorldLessons(world.id)
      .filter((l) => l.playable)
      .map((l) => ({
        id: l.id,
        kind: isChallengeLesson(l) ? "quiz" : undefined,
        titleEn: l.titleEn,
        minutes: l.durationMin,
        href: `/danh-van/path/${l.id}`,
        done: isPathLessonComplete(state, l.id),
        stars: state.lessons[l.id]?.stars,
        open: isPathLessonUnlocked(state, l.id),
      })),
  }));
}

function cafeSections(): DraftSection[] {
  const pack = loadPackProgress();
  const sentences = loadSentencesProgress();
  return [
    {
      id: "words",
      titleEn: "First 100 words",
      items: listPackLessons().map((l) => ({
        id: l.id,
        titleEn: l.titleEn,
        detail: packLessonWords(l)
          .neu.slice(0, 3)
          .map((w) => w.vi)
          .join(", "),
        minutes: 8,
        href: `/vocab/pack/${l.id}`,
        done: isPackLessonComplete(l.id, pack),
        open: isPackLessonUnlocked(l.id, pack),
      })),
    },
    {
      id: "sentences",
      titleEn: "Everyday sentences",
      items: listEssentialLessons().map((l) => ({
        id: l.id,
        titleEn: l.titleEn,
        minutes: 12,
        href: `/sentences/${l.id}`,
        done: isEssentialLessonComplete(l.id, sentences),
        open: isEssentialLessonUnlocked(l.id, sentences),
      })),
    },
  ];
}

function saigonSections(): DraftSection[] {
  const soon = ["u6", "u8"].flatMap((id) => getJourneyUnit(id) ?? []);
  return [
    {
      id: "first-words",
      items: [
        ...(getJourneyUnit("u1")?.lessons ?? []).map((l) => {
          const status = journeyLessonStatus(l);
          return {
            id: l.id,
            titleEn: l.titleEn,
            minutes: l.durationMin,
            href: l.href ?? null,
            done: status === "completed",
            open: status === "available",
          };
        }),
        ...soon
          .filter((unit) => unit.lessons.every((l) => l.kind === "shell"))
          .map((unit) => ({
            id: unit.id,
            titleEn: unit.titleEn,
            minutes: 0,
            href: null,
            done: false,
            open: false,
            comingSoon: true,
          })),
      ],
    },
  ];
}

function karaokeSections(): DraftSection[] {
  const lessons = getJourneyUnit("u7")?.lessons ?? [];
  return [
    {
      id: "songs",
      items: listKaraokeCurriculumHooks()
        .filter((hook) => isApprovedKaraokeSongId(hook.songId))
        .map((hook) => {
          const total = APPROVED_KARAOKE_LINE_TOTALS[hook.songId as ApprovedKaraokeSongId];
          const learned = Math.min(total, new Set(getLearnLyricsProgress(hook.songId).completedLineIds).size);
          return {
            id: hook.songId,
            titleEn: hook.titleVi,
            detail: `${learned} of ${total} lines learned`,
            minutes: lessons.find((l) => l.karaokeSongId === hook.songId)?.durationMin ?? 12,
            href: hook.href,
            // Opening a song or tapping a tab stamps a Sing mode, so only finished lines count here.
            done: learned >= total,
            open: true,
          };
        }),
    },
  ];
}

const CHAPTERS: (ChapterInfo & { build: () => DraftSection[] })[] = [
  {
    id: "home",
    placeEn: "At Home",
    placeVi: "Nhà Việt",
    subjectEn: "Alphabet",
    tagEn: "Alphabet",
    blurbEn: "29 letters, with each letter’s name and its reading sound.",
    more: { href: "/alphabet", label: "Letter chart and quick check" },
    build: alphabetSections,
  },
  {
    id: "lotus",
    placeEn: "Lotus Garden",
    placeVi: "Vườn sen",
    subjectEn: "Six tones and marks",
    tagEn: "Tones",
    blurbEn: "Six tones that change a word’s meaning, and the marks that show them.",
    more: { href: "/dau-thanh?chapter=practice", label: "Extra tone practice" },
    build: toneSections,
  },
  {
    id: "market",
    placeEn: "Local Market",
    placeVi: "Chợ quê",
    subjectEn: "Đánh Vần and word building",
    tagEn: "Đánh Vần",
    blurbEn: "Join sounds to read whole words: bờ + a = ba.",
    more: { href: "/danh-van", label: "Badges and spelling practice" },
    build: danhVanSections,
  },
  {
    id: "cafe",
    placeEn: "Vietnamese Café",
    placeVi: "Quán cà phê",
    subjectEn: "Words and everyday sentences",
    tagEn: "Words",
    blurbEn: "Your first 100 words with pictures, then useful sentences.",
    more: { href: "/vocab/pack/review", label: "Review these words" },
    build: cafeSections,
  },
  {
    id: "saigon",
    placeEn: "Around Saigon",
    placeVi: "Phố Sài Gòn",
    subjectEn: "Real-life conversations",
    tagEn: "Conversations",
    blurbEn: "Say hello, give your name, order a coffee, and ask a question.",
    more: null,
    build: saigonSections,
  },
  {
    id: "karaoke",
    placeEn: "Karaoke Night",
    placeVi: "Phòng karaoke",
    subjectEn: "Listening, reading and singing",
    tagEn: "Songs",
    blurbEn: "Learn a song line by line, then sing it.",
    more: { href: "/sing", label: "All songs" },
    build: karaokeSections,
  },
];

export function loadAdventureMap(): Chapter[] {
  return CHAPTERS.map(({ build, ...info }, i) => assemble(info, i + 1, build()));
}

export function chapterCheckpoints(chapter: Chapter): Checkpoint[] {
  return chapter.sections.flatMap((s) => s.checkpoints);
}

/** How many checkpoints the drawn path holds. */
export const PAGE_SIZE = 8;

/** One screenful of the path. */
export type MapPage = { sectionTitle: string | null; checkpoints: Checkpoint[] };

export function chapterPages(chapter: Chapter): MapPage[] {
  return chapter.sections.flatMap((section) =>
    Array.from({ length: Math.ceil(section.checkpoints.length / PAGE_SIZE) }, (_, i) => ({
      sectionTitle: section.titleEn,
      checkpoints: section.checkpoints.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE),
    })),
  );
}

export type MapPosition = { chapter: Chapter; section: MapSection; checkpoint: Checkpoint };

export function mapPositions(chapters: Chapter[]): MapPosition[] {
  return chapters.flatMap((chapter) =>
    chapter.sections.flatMap((section) =>
      section.checkpoints.map((checkpoint) => ({ chapter, section, checkpoint })),
    ),
  );
}

/** First open, unfinished checkpoint from a chapter onward, then from the start. */
export function nextCheckpoint(chapters: Chapter[], from: ChapterId = "home"): MapPosition | null {
  const start = chapters.findIndex((c) => c.id === from);
  return (
    mapPositions([...chapters.slice(start), ...chapters.slice(0, start)]).find(
      (p) => p.checkpoint.state === "available",
    ) ?? null
  );
}

/**
 * Marks the one checkpoint Home continues. When Home points outside the map, such as
 * Family Inbox, that is the first open checkpoint.
 */
export function markCurrent(chapters: Chapter[], continueHref: string): Chapter[] {
  const open = mapPositions(chapters).filter((p) => p.checkpoint.state === "available");
  const current = (open.find((p) => p.checkpoint.href === continueHref) ?? open[0])?.checkpoint;
  if (!current) return chapters;
  return chapters.map((chapter) => ({
    ...chapter,
    sections: chapter.sections.map((section) => ({
      ...section,
      checkpoints: section.checkpoints.map((c) => (c === current ? { ...c, state: "current" as const } : c)),
    })),
  }));
}

export function progressText({ completed, total, remaining, done }: Chapter): string {
  if (done) return `All ${total} lessons completed`;
  return `${completed} of ${total} lessons completed · ${remaining} remaining`;
}
