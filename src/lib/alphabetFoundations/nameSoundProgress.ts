/**
 * Optional name/sound practice progress.
 * Separate from ami-lingua.alphabet-foundations.v1 so existing group progress stays intact.
 */

import type { KeyValueStore } from "@/lib/experience/store";
import { browserStore } from "@/lib/experience/store";

export const NAME_SOUND_PROGRESS_KEY = "ami-lingua.alphabet-name-sound.v1";

export type NameSoundProgress = {
  version: 1;
  completedGroupIds: string[];
  updatedAt: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

export function defaultNameSoundProgress(): NameSoundProgress {
  return { version: 1, completedGroupIds: [], updatedAt: nowIso() };
}

export function parseNameSoundProgress(raw: string | null): NameSoundProgress {
  const base = defaultNameSoundProgress();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<NameSoundProgress>;
    if (parsed.version !== 1) return base;
    return {
      version: 1,
      completedGroupIds: Array.isArray(parsed.completedGroupIds)
        ? parsed.completedGroupIds.filter((id) => typeof id === "string")
        : [],
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : nowIso(),
    };
  } catch {
    return base;
  }
}

export function loadNameSoundProgress(store: KeyValueStore = browserStore()): NameSoundProgress {
  return parseNameSoundProgress(store.getItem(NAME_SOUND_PROGRESS_KEY));
}

export function markNameSoundPracticeComplete(
  store: KeyValueStore,
  groupId: string,
): NameSoundProgress {
  const prev = loadNameSoundProgress(store);
  const completedGroupIds = prev.completedGroupIds.includes(groupId)
    ? prev.completedGroupIds
    : [...prev.completedGroupIds, groupId];
  const next = { version: 1 as const, completedGroupIds, updatedAt: nowIso() };
  store.setItem(NAME_SOUND_PROGRESS_KEY, JSON.stringify(next));
  return next;
}
