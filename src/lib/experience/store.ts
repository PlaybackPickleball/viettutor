/**
 * Which learning experience is active.
 * Vietnamese letter progress stays in its own localStorage key.
 * Choosing or switching a course never rewrites that record.
 */

import { ENGLISH_COURSE_ENABLED } from "./englishCourse";

export const EXPERIENCE_IDS = ["en_to_vi", "vi_to_en"] as const;
export type ExperienceId = (typeof EXPERIENCE_IDS)[number];

export type TextSize = "standard" | "large";

export type CourseRecord = {
  version: 1;
  active: ExperienceId;
  textSize: TextSize;
  /** True only after the learner taps a welcome card or switches in settings. */
  chosen: true;
  updatedAt: string;
};

export const COURSE_KEY = "ami-lingua.course.v1";
const TEXT_SIZE_KEY = "ami-lingua.text-size";
/** Existing local storage keys. Read to detect a returning learner. Never overwritten here. */
export const VIETNAMESE_PROGRESS_KEYS = [
  "ami-lingua.progress.v2",
  "ami-lingua.progress.v1",
  "ami-lingua.phonics-path.v1",
  "ami-lingua.journey.v1",
  "ami-lingua.vi-onboarding.v1",
  "ami-lingua.alphabet-foundations.v1",
  "ami-lingua.family-inbox.v1",
] as const;
/** English course progress key (owned by english/progress). Read-only detection. */
export const ENGLISH_PROGRESS_DETECT_KEY = "ami-lingua.vi-to-en.v1";

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function memoryStore(seed: Record<string, string> = {}): KeyValueStore & {
  snapshot(): Record<string, string>;
} {
  const mem = new Map(Object.entries(seed));
  return {
    getItem: (key) => (mem.has(key) ? mem.get(key)! : null),
    setItem: (key, value) => {
      mem.set(key, value);
    },
    snapshot: () => Object.fromEntries(mem.entries()),
  };
}

export function browserStore(): KeyValueStore {
  if (typeof window === "undefined") {
    throw new Error("browserStore is only available in the browser");
  }
  return window.localStorage;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function parseCourse(raw: string | null): CourseRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CourseRecord>;
    if (parsed.version !== 1) return null;
    if (parsed.active !== "en_to_vi" && parsed.active !== "vi_to_en") return null;
    if (parsed.chosen !== true) return null;
    const textSize: TextSize = parsed.textSize === "large" ? "large" : "standard";
    return {
      version: 1,
      active: parsed.active,
      textSize,
      chosen: true,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : nowIso(),
    };
  } catch {
    return null;
  }
}

export function hasVietnameseProgress(store: KeyValueStore): boolean {
  return VIETNAMESE_PROGRESS_KEYS.some((key) => {
    const raw = store.getItem(key);
    if (!raw || raw.length <= 2) return false;
    // Onboarding-only stub does not count until completed or other VI stamps exist.
    if (key === "ami-lingua.vi-onboarding.v1") {
      try {
        const parsed = JSON.parse(raw) as { completed?: boolean };
        return Boolean(parsed.completed);
      } catch {
        return false;
      }
    }
    return true;
  });
}

export function hasEnglishProgress(store: KeyValueStore): boolean {
  const raw = store.getItem(ENGLISH_PROGRESS_DETECT_KEY);
  if (!raw || raw.length <= 2) return false;
  try {
    const parsed = JSON.parse(raw) as {
      onboardingCompleted?: boolean;
      lessons?: Record<string, unknown>;
      attempts?: unknown[];
      updatedAt?: string;
    };
    if (parsed.onboardingCompleted) return true;
    if (parsed.lessons && Object.keys(parsed.lessons).length > 0) return true;
    if (Array.isArray(parsed.attempts) && parsed.attempts.length > 0) return true;
    return false;
  } catch {
    return false;
  }
}

function progressUpdatedAt(store: KeyValueStore, key: string): string | null {
  const raw = store.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { updatedAt?: string };
    return typeof parsed.updatedAt === "string" ? parsed.updatedAt : null;
  } catch {
    return null;
  }
}

/** Prefer the course with the freshest progress stamp when both exist and none is chosen. */
export function inferLastUsedCourse(store: KeyValueStore): ExperienceId | null {
  const viTimes = [
    progressUpdatedAt(store, "ami-lingua.phonics-path.v1"),
    progressUpdatedAt(store, "ami-lingua.progress.v2"),
    progressUpdatedAt(store, "ami-lingua.journey.v1"),
    progressUpdatedAt(store, "ami-lingua.vi-onboarding.v1"),
  ].filter(Boolean) as string[];
  const enTime = progressUpdatedAt(store, ENGLISH_PROGRESS_DETECT_KEY);
  const viLatest = viTimes.sort().at(-1) ?? null;
  if (viLatest && enTime) return viLatest >= enTime ? "en_to_vi" : "vi_to_en";
  if (viLatest) return "en_to_vi";
  if (enTime) return "vi_to_en";
  return null;
}

export type CourseResolveResult = {
  record: CourseRecord | null;
  /** True when both courses have progress and we need an explicit picker. */
  needsExplicitChoice: boolean;
  /** True when we auto-applied a course from known progress (additive write). */
  autoApplied: boolean;
};

/**
 * Load the active course. When the chosen flag is missing, honor known progress:
 * one course → that course; both → last-used if timestamps resolve, else explicit choice.
 * Never wipes learner data.
 */
export function loadCourse(store: KeyValueStore): { record: CourseRecord | null; migrated: boolean } {
  const existing = parseCourse(store.getItem(COURSE_KEY));
  if (existing?.chosen) return { record: existing, migrated: false };
  return { record: null, migrated: false };
}

/**
 * Resolve which dashboard to open. May write an additive course choice when progress
 * clearly belongs to a single course (or last-used when both).
 */
export function resolveCourseEntry(store: KeyValueStore): CourseResolveResult {
  const existing = parseCourse(store.getItem(COURSE_KEY));
  if (existing?.chosen) {
    return { record: existing, needsExplicitChoice: false, autoApplied: false };
  }

  const vi = hasVietnameseProgress(store);
  const en = hasEnglishProgress(store);

  if (!ENGLISH_COURSE_ENABLED) {
    if (vi) {
      return {
        record: setActiveCourse(store, "en_to_vi"),
        needsExplicitChoice: false,
        autoApplied: true,
      };
    }
    return { record: null, needsExplicitChoice: false, autoApplied: false };
  }

  if (vi && !en) {
    return {
      record: setActiveCourse(store, "en_to_vi"),
      needsExplicitChoice: false,
      autoApplied: true,
    };
  }
  if (en && !vi) {
    return {
      record: setActiveCourse(store, "vi_to_en"),
      needsExplicitChoice: false,
      autoApplied: true,
    };
  }
  if (vi && en) {
    const last = inferLastUsedCourse(store);
    if (last) {
      return {
        record: setActiveCourse(store, last),
        needsExplicitChoice: false,
        autoApplied: true,
      };
    }
    return { record: null, needsExplicitChoice: true, autoApplied: false };
  }

  return { record: null, needsExplicitChoice: false, autoApplied: false };
}

export function saveCourse(store: KeyValueStore, record: CourseRecord): CourseRecord {
  const next = { ...record, version: 1 as const, updatedAt: nowIso() };
  store.setItem(COURSE_KEY, JSON.stringify(next));
  return next;
}

export function readTextSize(store: KeyValueStore): TextSize {
  const current = parseCourse(store.getItem(COURSE_KEY));
  if (current) return current.textSize;
  return store.getItem(TEXT_SIZE_KEY) === "large" ? "large" : "standard";
}

export function setActiveCourse(store: KeyValueStore, active: ExperienceId): CourseRecord {
  const current = parseCourse(store.getItem(COURSE_KEY));
  return saveCourse(store, {
    version: 1,
    active,
    textSize: current?.textSize ?? readTextSize(store),
    chosen: true,
    updatedAt: nowIso(),
  });
}

/** Saves text size. Does not choose a course when the learner has not picked one yet. */
export function setTextSize(store: KeyValueStore, textSize: TextSize): TextSize {
  const current = parseCourse(store.getItem(COURSE_KEY));
  if (!current) {
    store.setItem(TEXT_SIZE_KEY, textSize);
    return textSize;
  }
  saveCourse(store, { ...current, textSize, chosen: true, updatedAt: nowIso() });
  return textSize;
}

export function uiLanguage(active: ExperienceId | null): "en" | "vi" {
  return active === "vi_to_en" ? "vi" : "en";
}
