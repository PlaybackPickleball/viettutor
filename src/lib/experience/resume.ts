/**
 * Additive per-course resume pointers (ami-lingua.resume.v1).
 * Never wipes alphabet / Đánh Vần / English / journey progress stores.
 */

import {
  getAlphabetGroup,
} from "@/lib/alphabetFoundations/groups";
import {
  alphabetOverallProgress,
  isAlphabetFresh,
  loadAlphabetFoundations,
  resolveAlphabetContinue,
} from "@/lib/alphabetFoundations/progress";
import { getInboxMission, inboxSteps } from "@/lib/familyInbox/missions";
import type { InboxMission } from "@/lib/familyInbox/types";
import {
  inboxOverall,
  loadFamilyInbox,
  resolveInboxContinue,
  setInboxPathChoice,
} from "@/lib/familyInbox/progress";
import {
  continuePathHref,
  getPathLesson,
  isPathLessonComplete,
  isPathLessonUnlocked,
  loadPathProgress,
  pathMastery,
  type PathProgressState,
} from "@/lib/phonics/learningPath";
import { getJourneyUnit } from "@/lib/journey/catalog";
import { isJourneyLessonComplete, resolveContinueLearning } from "@/lib/journey/progress";
import { getJourneyPlayableLesson } from "@/lib/journey/engine";
import type { ContinueLearningTarget } from "@/lib/journey/types";
import { loadAdventureMap, nextCheckpoint, progressText, type ChapterId } from "@/lib/learn/adventureMap";
import type { KeyValueStore } from "./store";
import { browserStore } from "./store";

export const RESUME_KEY = "ami-lingua.resume.v1";

export type ViTrack = "guided" | "danh_van" | "alphabet" | "family_inbox";

export type TrackResumePointer = {
  lessonId: string;
  /** Saved exercise index when mid-lesson; omit / 0 means reopen from start. */
  exerciseIndex?: number;
  updatedAt: string;
};

export type ResumeRecord = {
  version: 1;
  /** Last meaningful Vietnamese lesson track (not merely last bottom-nav tab). */
  lastViTrack?: ViTrack;
  /** The track Home continues. Only a learner choice changes it, never a visit. */
  chosenTrack?: ViTrack;
  guided?: TrackResumePointer;
  danhVan?: TrackResumePointer;
  alphabet?: TrackResumePointer;
  familyInbox?: TrackResumePointer;
  updatedAt: string;
};

export function defaultResume(): ResumeRecord {
  return { version: 1, updatedAt: new Date().toISOString() };
}

export function parseResume(raw: string | null): ResumeRecord {
  if (!raw) return defaultResume();
  try {
    const parsed = JSON.parse(raw) as Partial<ResumeRecord>;
    if (parsed.version !== 1) return defaultResume();
    return {
      version: 1,
      lastViTrack: asTrack(parsed.lastViTrack),
      chosenTrack: asTrack(parsed.chosenTrack),
      guided: sanitizePointer(parsed.guided),
      danhVan: sanitizePointer(parsed.danhVan),
      alphabet: sanitizePointer(parsed.alphabet),
      familyInbox: sanitizePointer(parsed.familyInbox),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return defaultResume();
  }
}

function asTrack(value: unknown): ViTrack | undefined {
  return value === "danh_van" || value === "guided" || value === "alphabet" || value === "family_inbox"
    ? value
    : undefined;
}

function sanitizePointer(p: Partial<TrackResumePointer> | undefined): TrackResumePointer | undefined {
  if (!p || typeof p.lessonId !== "string" || !p.lessonId) return undefined;
  const exerciseIndex =
    typeof p.exerciseIndex === "number" && p.exerciseIndex >= 0
      ? Math.floor(p.exerciseIndex)
      : undefined;
  return {
    lessonId: p.lessonId,
    exerciseIndex,
    updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : new Date().toISOString(),
  };
}

export function loadResume(store: KeyValueStore = browserStore()): ResumeRecord {
  return parseResume(store.getItem(RESUME_KEY));
}

export function saveResume(store: KeyValueStore, record: ResumeRecord): ResumeRecord {
  const next: ResumeRecord = { ...record, version: 1, updatedAt: new Date().toISOString() };
  store.setItem(RESUME_KEY, JSON.stringify(next));
  return next;
}

function pathChoiceTrack(store: KeyValueStore): ViTrack | undefined {
  const choice = loadFamilyInbox(store).pathChoice;
  if (choice === "heritage") return "family_inbox";
  if (choice === "brand_new") return "alphabet";
  return undefined;
}

/** Track Home should continue, or undefined when the learner has none yet. */
export function currentTrack(store: KeyValueStore, resume: ResumeRecord = loadResume(store)): ViTrack | undefined {
  return resume.chosenTrack ?? pathChoiceTrack(store) ?? resume.lastViTrack;
}

/** Save an explicit choice. Every lesson pointer stays where it was. */
export function chooseTrack(store: KeyValueStore, track: ViTrack): ResumeRecord {
  if (track === "family_inbox") setInboxPathChoice(store, "heritage");
  if (track === "alphabet") setInboxPathChoice(store, "brand_new");
  return saveResume(store, { ...loadResume(store), chosenTrack: track });
}

export function touchGuidedActivity(
  store: KeyValueStore,
  lessonId: string,
  exerciseIndex = 0,
): ResumeRecord {
  const prev = loadResume(store);
  return saveResume(store, {
    ...prev,
    chosenTrack: currentTrack(store, prev) ?? "guided",
    lastViTrack: "guided",
    guided: {
      lessonId,
      exerciseIndex,
      updatedAt: new Date().toISOString(),
    },
  });
}

export function touchDanhVanActivity(
  store: KeyValueStore,
  lessonId: string,
  exerciseIndex = 0,
): ResumeRecord {
  const prev = loadResume(store);
  return saveResume(store, {
    ...prev,
    chosenTrack: currentTrack(store, prev) ?? "danh_van",
    lastViTrack: "danh_van",
    danhVan: {
      lessonId,
      exerciseIndex,
      updatedAt: new Date().toISOString(),
    },
  });
}

export function touchAlphabetActivity(
  store: KeyValueStore,
  groupId: string,
  stepIndex = 0,
): ResumeRecord {
  const prev = loadResume(store);
  return saveResume(store, {
    ...prev,
    chosenTrack: currentTrack(store, prev) ?? "alphabet",
    lastViTrack: "alphabet",
    alphabet: {
      lessonId: groupId,
      exerciseIndex: stepIndex,
      updatedAt: new Date().toISOString(),
    },
  });
}

export function touchFamilyInboxActivity(
  store: KeyValueStore,
  missionId: string,
  stepIndex = 0,
): ResumeRecord {
  const prev = loadResume(store);
  return saveResume(store, {
    ...prev,
    chosenTrack: currentTrack(store, prev) ?? "family_inbox",
    lastViTrack: "family_inbox",
    familyInbox: {
      lessonId: missionId,
      exerciseIndex: stepIndex,
      updatedAt: new Date().toISOString(),
    },
  });
}

export type HomeCtaKind = "start" | "resume" | "start_next";

export type HomePrimaryTarget = {
  href: string;
  courseLabel: string;
  lessonTitle: string;
  durationMin: number;
  ctaKind: HomeCtaKind;
  ctaLabel: string;
  progressLabel: string;
  progressPct: number;
  track: ViTrack;
  /** 1-based step the lesson reopens on. Null when it starts from the beginning. */
  stepNumber: number | null;
  stepTotal: number | null;
  /** Estimated minutes left in this lesson, from its length and saved step. */
  minutesLeft: number;
  /** Set when the chosen track is finished and Home moves along the map. */
  finishedNote?: string;
  /** Guided ContinueLearningTarget when track is guided (for Learn page reuse). */
  guided?: ContinueLearningTarget;
};

type StepInfo = Pick<HomePrimaryTarget, "stepNumber" | "stepTotal" | "minutesLeft">;

function stepInfo(durationMin: number, stepTotal: number | null, stepIndex = 0): StepInfo {
  if (!stepTotal || stepIndex <= 0 || stepIndex >= stepTotal) {
    return { stepNumber: null, stepTotal, minutesLeft: durationMin };
  }
  return {
    stepNumber: stepIndex + 1,
    stepTotal,
    minutesLeft: Math.max(1, Math.ceil((durationMin * (stepTotal - stepIndex)) / stepTotal)),
  };
}

function danhVanTarget(
  path: PathProgressState,
  resume: ResumeRecord,
): HomePrimaryTarget {
  const pointer = resume.danhVan;
  const hasPosition =
    pointer &&
    typeof pointer.exerciseIndex === "number" &&
    pointer.exerciseIndex > 0 &&
    getPathLesson(pointer.lessonId)?.playable &&
    isPathLessonUnlocked(path, pointer.lessonId) &&
    !isPathLessonComplete(path, pointer.lessonId);

  if (hasPosition && pointer) {
    const lesson = getPathLesson(pointer.lessonId)!;
    return {
      href: `/danh-van/path/${lesson.id}`,
      courseLabel: "Spelling aloud · Đánh Vần",
      lessonTitle: lesson.titleEn,
      durationMin: lesson.durationMin,
      ctaKind: "resume",
      ctaLabel: "Resume",
      progressLabel: "Pick up where you left off",
      progressPct: Math.min(
        99,
        Math.round(((pointer.exerciseIndex ?? 0) / Math.max(1, lesson.exercises.length)) * 100),
      ),
      track: "danh_van",
      ...stepInfo(lesson.durationMin, lesson.exercises.length, pointer.exerciseIndex),
    };
  }

  // Unfinished last lesson without a saved mid position → reopen from start, label honestly.
  if (
    pointer &&
    getPathLesson(pointer.lessonId)?.playable &&
    isPathLessonUnlocked(path, pointer.lessonId) &&
    !isPathLessonComplete(path, pointer.lessonId)
  ) {
    const lesson = getPathLesson(pointer.lessonId)!;
    return {
      href: `/danh-van/path/${lesson.id}`,
      courseLabel: "Spelling aloud · Đánh Vần",
      lessonTitle: lesson.titleEn,
      durationMin: lesson.durationMin,
      ctaKind: "start",
      ctaLabel: "Start",
      progressLabel: "Starts from the beginning of this lesson",
      progressPct: 0,
      track: "danh_van",
      ...stepInfo(lesson.durationMin, lesson.exercises.length),
    };
  }

  // Last complete (or invalid pointer) → next available on the same track.
  const href = continuePathHref(path);
  const id = href.split("/").pop() ?? "w0-l01";
  const lesson = getPathLesson(id);
  const title = lesson?.titleEn ?? "Sound a";
  const anyDone = Object.values(path.lessons).some((l) => l?.completed);
  const ctaKind: HomeCtaKind = anyDone ? "start_next" : "start";
  return {
    href,
    courseLabel: "Spelling aloud · Đánh Vần",
    lessonTitle: title,
    durationMin: lesson?.durationMin ?? 3,
    ctaKind,
    ctaLabel: ctaKind === "start_next" ? "Start next" : "Start",
    progressLabel: anyDone ? "Next lesson" : "First lesson",
    progressPct: 0,
    track: "danh_van",
    ...stepInfo(lesson?.durationMin ?? 3, lesson?.exercises.length ?? null),
  };
}

/** The café lesson has its own screens instead of path exercises. */
export const CAFE_STEP_TOTAL = 3;

function guidedSteps(lessonId: string): number | null {
  if (lessonId === "u1-l01") return CAFE_STEP_TOTAL;
  return getJourneyPlayableLesson(lessonId)?.exercises.length ?? null;
}

function guidedTarget(resume: ResumeRecord): HomePrimaryTarget {
  const continueTarget = resolveContinueLearning();
  const pointer = resume.guided;
  const unfinished =
    pointer &&
    pointer.lessonId === continueTarget.lessonId &&
    typeof pointer.exerciseIndex === "number" &&
    pointer.exerciseIndex > 0;

  if (unfinished && pointer) {
    return {
      href: continueTarget.href,
      courseLabel: "First words · Từ đầu tiên",
      lessonTitle: continueTarget.lessonTitle,
      durationMin: continueTarget.durationMin,
      ctaKind: "resume",
      ctaLabel: "Resume",
      progressLabel: continueTarget.progressLabel,
      progressPct: continueTarget.progressPct,
      track: "guided",
      ...stepInfo(continueTarget.durationMin, guidedSteps(pointer.lessonId), pointer.exerciseIndex),
      guided: continueTarget,
    };
  }

  const anyJourney = continueTarget.progressPct > 0 || continueTarget.lessonId !== "u1-l01";
  // First lesson with no progress → Start; otherwise Start / Start next based on position.
  const ctaKind: HomeCtaKind =
    continueTarget.lessonId === "u1-l01" && continueTarget.progressPct === 0
      ? "start"
      : "start_next";

  return {
    href: continueTarget.href,
    courseLabel: "First words · Từ đầu tiên",
    lessonTitle: continueTarget.lessonTitle,
    durationMin: continueTarget.durationMin,
    ctaKind: anyJourney || continueTarget.progressPct > 0 ? ctaKind : "start",
    ctaLabel:
      continueTarget.lessonId === "u1-l01" && continueTarget.progressPct === 0
        ? "Start"
        : "Start next",
    progressLabel: continueTarget.progressLabel,
    progressPct: continueTarget.progressPct,
    track: "guided",
    ...stepInfo(continueTarget.durationMin, guidedSteps(continueTarget.lessonId)),
    guided: continueTarget,
  };
}

function alphabetTarget(store: KeyValueStore): HomePrimaryTarget {
  const foundations = loadAlphabetFoundations(store);
  const cont = resolveAlphabetContinue(foundations);
  const overall = alphabetOverallProgress(foundations);
  const group = getAlphabetGroup(cont.groupId);
  const ctaLabel =
    cont.ctaKind === "resume"
      ? "Resume"
      : cont.ctaKind === "start_next"
        ? "Start next"
        : "Start Alphabet";
  const saved = foundations.groups[cont.groupId];
  return {
    href: cont.href,
    courseLabel: "Alphabet · Bảng chữ cái",
    lessonTitle: cont.titleEn,
    durationMin: group?.durationMin ?? 3,
    ctaKind: cont.ctaKind,
    ctaLabel,
    progressLabel: `${overall.completed} of ${overall.total} groups done`,
    progressPct: overall.pct,
    track: "alphabet",
    ...stepInfo(
      group?.durationMin ?? 3,
      group?.steps.length ?? null,
      saved && !saved.completed ? saved.stepIndex : 0,
    ),
  };
}

function inboxStepInfo(mission: InboxMission | undefined, step: string | undefined): StepInfo {
  if (!mission) return stepInfo(2, null);
  const steps = inboxSteps(mission);
  return stepInfo(mission.durationMin, steps.length, steps.findIndex((s) => s === step));
}

function familyInboxTarget(store: KeyValueStore): HomePrimaryTarget {
  const inbox = loadFamilyInbox(store);
  const cont = resolveInboxContinue(inbox);
  const overall = inboxOverall(inbox);
  const mission = getInboxMission(cont.missionId);
  const ctaLabel =
    cont.ctaKind === "resume"
      ? "Resume"
      : cont.ctaKind === "start_next"
        ? "Next message"
        : "Try a family message";
  return {
    href: cont.href,
    courseLabel: "Family Inbox · Tin nhắn gia đình",
    lessonTitle: cont.titleEn,
    durationMin: mission?.durationMin ?? 2,
    ctaKind: cont.ctaKind,
    ctaLabel,
    progressLabel: `${overall.completed} of ${overall.total} messages done`,
    progressPct: overall.pct,
    track: "family_inbox",
    ...inboxStepInfo(mission, inbox.missions[cont.missionId]?.step),
  };
}

/** Where each finished track goes next on the map, and how Home says so. */
const AFTER_TRACK: Record<ViTrack, { from: ChapterId; note: string }> = {
  family_inbox: { from: "home", note: "You’ve answered every family message. Next on your map:" },
  alphabet: { from: "lotus", note: "You’ve finished the alphabet. Next on your map:" },
  guided: { from: "lotus", note: "You’ve finished your first words. Next on your map:" },
  danh_van: { from: "cafe", note: "You’ve finished Đánh Vần. Next on your map:" },
};

/** A finished track hands over to the next open lesson on the map. */
function continueOnMap(finishedTrack: ViTrack): HomePrimaryTarget | null {
  const { from, note } = AFTER_TRACK[finishedTrack];
  const next = nextCheckpoint(loadAdventureMap(), from);
  if (!next?.checkpoint.href) return null;
  const { chapter, checkpoint } = next;
  return {
    href: checkpoint.href!,
    courseLabel: `${chapter.placeEn} · ${chapter.subjectEn}`,
    lessonTitle: checkpoint.titleEn,
    durationMin: checkpoint.minutes,
    ctaKind: "start_next",
    ctaLabel: chapter.completed > 0 ? "Continue" : "Start next",
    progressLabel: progressText(chapter),
    progressPct: Math.round((chapter.completed / Math.max(1, chapter.total)) * 100),
    track: finishedTrack,
    ...stepInfo(checkpoint.minutes, null),
    finishedNote: note,
  };
}

function firstWordsFinished(): boolean {
  return (getJourneyUnit("u1")?.lessons ?? []).every((l) => isJourneyLessonComplete(l));
}

function trackTarget(
  store: KeyValueStore,
  path: PathProgressState,
  resume: ResumeRecord,
  track: ViTrack,
): HomePrimaryTarget {
  if (track === "danh_van") {
    const { completed, total } = pathMastery(path);
    return (completed >= total ? continueOnMap(track) : null) ?? danhVanTarget(path, resume);
  }
  if (track === "guided") {
    return (firstWordsFinished() ? continueOnMap(track) : null) ?? guidedTarget(resume);
  }
  const progress =
    track === "alphabet"
      ? alphabetOverallProgress(loadAlphabetFoundations(store))
      : inboxOverall(loadFamilyInbox(store));
  const onMap = progress.completed >= progress.total ? continueOnMap(track) : null;
  return onMap ?? (track === "alphabet" ? alphabetTarget(store) : familyInboxTarget(store));
}

/**
 * One primary Home destination for the Vietnamese course.
 * The chosen track wins. Using another feature never switches it.
 * Never invents guided completion from Đánh Vần stamps alone.
 */
export function resolveHomePrimary(
  store: KeyValueStore = browserStore(),
  path: PathProgressState = loadPathProgress(),
): HomePrimaryTarget {
  const resume = loadResume(store);
  const track = currentTrack(store, resume);
  if (track) return trackTarget(store, path, resume, track);
  if (Object.keys(path.lessons).length > 0) return danhVanTarget(path, resume);
  if (!isAlphabetFresh(loadAlphabetFoundations(store))) return trackTarget(store, path, resume, "alphabet");
  if (inboxOverall(loadFamilyInbox(store)).started) return trackTarget(store, path, resume, "family_inbox");
  // No path choice yet: Home shows the chooser instead of this target.
  return trackTarget(store, path, resume, "guided");
}

/** True when Home should show heritage vs brand-new chooser (no track / path yet). */
export function needsHomePathChooser(store: KeyValueStore = browserStore()): boolean {
  if (currentTrack(store)) return false;
  if (inboxOverall(loadFamilyInbox(store)).started) return false;
  if (Object.keys(loadPathProgress().lessons).length > 0) return false;
  const foundations = loadAlphabetFoundations(store);
  if (!isAlphabetFresh(foundations)) return false;
  return true;
}
