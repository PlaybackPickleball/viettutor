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
import {
  getInboxMission,
} from "@/lib/familyInbox/missions";
import {
  inboxOverall,
  loadFamilyInbox,
  resolveInboxContinue,
} from "@/lib/familyInbox/progress";
import {
  continuePathHref,
  getPathLesson,
  isPathLessonComplete,
  isPathLessonUnlocked,
  loadPathProgress,
  type PathProgressState,
} from "@/lib/phonics/learningPath";
import { resolveContinueLearning } from "@/lib/journey/progress";
import type { ContinueLearningTarget } from "@/lib/journey/types";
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
    const lastViTrack =
      parsed.lastViTrack === "danh_van" ||
      parsed.lastViTrack === "guided" ||
      parsed.lastViTrack === "alphabet" ||
      parsed.lastViTrack === "family_inbox"
        ? parsed.lastViTrack
        : undefined;
    return {
      version: 1,
      lastViTrack,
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

export function touchGuidedActivity(
  store: KeyValueStore,
  lessonId: string,
  exerciseIndex = 0,
): ResumeRecord {
  const prev = loadResume(store);
  return saveResume(store, {
    ...prev,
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
  /** Guided ContinueLearningTarget when track is guided (for Learn page reuse). */
  guided?: ContinueLearningTarget;
};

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
      courseLabel: "Đánh Vần · Build syllables",
      lessonTitle: lesson.titleEn,
      durationMin: lesson.durationMin,
      ctaKind: "resume",
      ctaLabel: "Resume",
      progressLabel: "Mid-lesson · reopen where you left off",
      progressPct: Math.min(
        99,
        Math.round(((pointer.exerciseIndex ?? 0) / Math.max(1, lesson.exercises.length)) * 100),
      ),
      track: "danh_van",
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
      courseLabel: "Đánh Vần · Build syllables",
      lessonTitle: lesson.titleEn,
      durationMin: lesson.durationMin,
      ctaKind: "start",
      ctaLabel: "Start",
      progressLabel: "Reopen from the start of this lesson",
      progressPct: 0,
      track: "danh_van",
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
    courseLabel: "Đánh Vần · Build syllables",
    lessonTitle: title,
    durationMin: lesson?.durationMin ?? 3,
    ctaKind,
    ctaLabel: ctaKind === "start_next" ? "Start next" : "Start",
    progressLabel: anyDone ? "Next available on Đánh Vần" : "First playable lesson",
    progressPct: 0,
    track: "danh_van",
  };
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
      courseLabel: "Guided Vietnamese",
      lessonTitle: continueTarget.lessonTitle,
      durationMin: continueTarget.durationMin,
      ctaKind: "resume",
      ctaLabel: "Resume",
      progressLabel: continueTarget.progressLabel,
      progressPct: continueTarget.progressPct,
      track: "guided",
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
    courseLabel: "Guided Vietnamese",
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
        : "Start Alphabet · 3 min";
  return {
    href: cont.href,
    courseLabel: "Bảng chữ cái · Alphabet",
    lessonTitle: cont.titleEn,
    durationMin: group?.durationMin ?? 3,
    ctaKind: cont.ctaKind,
    ctaLabel,
    progressLabel: `${overall.completed}/${overall.total} groups`,
    progressPct: overall.pct,
    track: "alphabet",
  };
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
    courseLabel: "Tin nhắn gia đình · Family Inbox",
    lessonTitle: cont.titleEn,
    durationMin: mission?.durationMin ?? 2,
    ctaKind: cont.ctaKind,
    ctaLabel,
    progressLabel: `${overall.completed}/${overall.total} messages`,
    progressPct: overall.pct,
    track: "family_inbox",
  };
}

/**
 * One primary Home destination for the Vietnamese course.
 * Prefers last meaningful track. Heritage path → Family Inbox; brand-new → Alphabet.
 * Never invents guided completion from Đánh Vần stamps alone.
 */
export function resolveHomePrimary(
  store: KeyValueStore = browserStore(),
  path: PathProgressState = loadPathProgress(),
): HomePrimaryTarget {
  const resume = loadResume(store);
  if (resume.lastViTrack === "danh_van") {
    return danhVanTarget(path, resume);
  }
  if (resume.lastViTrack === "guided") {
    return guidedTarget(resume);
  }
  if (resume.lastViTrack === "alphabet") {
    return alphabetTarget(store);
  }
  if (resume.lastViTrack === "family_inbox") {
    return familyInboxTarget(store);
  }
  const pathTouched = Object.keys(path.lessons).length > 0;
  if (pathTouched) {
    return danhVanTarget(path, resume);
  }
  const foundations = loadAlphabetFoundations(store);
  if (!isAlphabetFresh(foundations)) {
    return alphabetTarget(store);
  }
  const inbox = loadFamilyInbox(store);
  if (inbox.pathChoice === "heritage" || inboxOverall(inbox).started) {
    return familyInboxTarget(store);
  }
  if (inbox.pathChoice === "brand_new") {
    return alphabetTarget(store);
  }
  // No path choice yet — Home UI shows chooser; soft default keeps café preview reachable.
  return guidedTarget(resume);
}

/** True when Home should show heritage vs brand-new chooser (no track / path yet). */
export function needsHomePathChooser(store: KeyValueStore = browserStore()): boolean {
  const resume = loadResume(store);
  if (resume.lastViTrack) return false;
  const inbox = loadFamilyInbox(store);
  if (inbox.pathChoice || inboxOverall(inbox).started) return false;
  const foundations = loadAlphabetFoundations(store);
  if (!isAlphabetFresh(foundations)) return false;
  return true;
}
