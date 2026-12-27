/**
 * Alphabet Foundations progress — separate from guided journey + Đánh Vần.
 * Never wipes other stores; never invents speaking mastery from written checks.
 */

import type { KeyValueStore } from "@/lib/experience/store";
import { browserStore } from "@/lib/experience/store";
import { getAlphabetGroup, listAlphabetGroups } from "./groups";

export const ALPHABET_FOUNDATIONS_KEY = "ami-lingua.alphabet-foundations.v1";

export type GroupProgress = {
  completed: boolean;
  /** Highest step index reached (0-based); resume mid-group. */
  stepIndex: number;
  /** Letters/choice ids missed in choose/recall — reshuffled later. */
  missedIds: string[];
  /** Spoken steps completed (not skipped). */
  spokenStepIds: string[];
  /** Spoken steps explicitly skipped — no mastery claim. */
  skippedSpeakIds: string[];
  updatedAt: string;
};

export type PlacementResult = {
  /** Group id to start at after written/listening check (not speaking mastery). */
  startGroupId: string;
  /** Groups marked familiar from correct written/listening answers. */
  familiarGroupIds: string[];
  completedAt: string;
  /** Honest label — never “speaking ready”. */
  noteEn: string;
};

export type AlphabetFoundationsState = {
  version: 1;
  groups: Record<string, GroupProgress>;
  placement: PlacementResult | null;
  /** Last group + step for one-tap resume. */
  lastGroupId: string | null;
  lastStepIndex: number;
  chartOpenedAt: string | null;
  updatedAt: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

function emptyGroup(): GroupProgress {
  return {
    completed: false,
    stepIndex: 0,
    missedIds: [],
    spokenStepIds: [],
    skippedSpeakIds: [],
    updatedAt: nowIso(),
  };
}

export function defaultAlphabetFoundations(): AlphabetFoundationsState {
  const groups: Record<string, GroupProgress> = {};
  for (const g of listAlphabetGroups()) {
    groups[g.id] = emptyGroup();
  }
  return {
    version: 1,
    groups,
    placement: null,
    lastGroupId: null,
    lastStepIndex: 0,
    chartOpenedAt: null,
    updatedAt: nowIso(),
  };
}

export function parseAlphabetFoundations(raw: string | null): AlphabetFoundationsState {
  const base = defaultAlphabetFoundations();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<AlphabetFoundationsState>;
    if (parsed.version !== 1) return base;
    const groups: Record<string, GroupProgress> = { ...base.groups };
    for (const [id, g] of Object.entries(parsed.groups ?? {})) {
      if (!groups[id]) groups[id] = emptyGroup();
      groups[id] = {
        ...emptyGroup(),
        ...g,
        missedIds: Array.isArray(g?.missedIds) ? g.missedIds.filter((x) => typeof x === "string") : [],
        spokenStepIds: Array.isArray(g?.spokenStepIds)
          ? g.spokenStepIds.filter((x) => typeof x === "string")
          : [],
        skippedSpeakIds: Array.isArray(g?.skippedSpeakIds)
          ? g.skippedSpeakIds.filter((x) => typeof x === "string")
          : [],
      };
    }
    return {
      version: 1,
      groups,
      placement: parsed.placement ?? null,
      lastGroupId: typeof parsed.lastGroupId === "string" ? parsed.lastGroupId : null,
      lastStepIndex:
        typeof parsed.lastStepIndex === "number" && parsed.lastStepIndex >= 0
          ? Math.floor(parsed.lastStepIndex)
          : 0,
      chartOpenedAt: typeof parsed.chartOpenedAt === "string" ? parsed.chartOpenedAt : null,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : nowIso(),
    };
  } catch {
    return base;
  }
}

export function loadAlphabetFoundations(
  store: KeyValueStore = browserStore(),
): AlphabetFoundationsState {
  return parseAlphabetFoundations(store.getItem(ALPHABET_FOUNDATIONS_KEY));
}

export function saveAlphabetFoundations(
  store: KeyValueStore,
  state: AlphabetFoundationsState,
): AlphabetFoundationsState {
  const next = { ...state, version: 1 as const, updatedAt: nowIso() };
  store.setItem(ALPHABET_FOUNDATIONS_KEY, JSON.stringify(next));
  return next;
}

export function touchAlphabetGroup(
  store: KeyValueStore,
  groupId: string,
  stepIndex: number,
): AlphabetFoundationsState {
  const prev = loadAlphabetFoundations(store);
  const group = prev.groups[groupId] ?? emptyGroup();
  return saveAlphabetFoundations(store, {
    ...prev,
    lastGroupId: groupId,
    lastStepIndex: stepIndex,
    groups: {
      ...prev.groups,
      [groupId]: {
        ...group,
        stepIndex: Math.max(group.stepIndex, stepIndex),
        updatedAt: nowIso(),
      },
    },
  });
}

export function recordAlphabetMiss(
  store: KeyValueStore,
  groupId: string,
  missId: string,
): AlphabetFoundationsState {
  const prev = loadAlphabetFoundations(store);
  const group = prev.groups[groupId] ?? emptyGroup();
  const missedIds = group.missedIds.includes(missId)
    ? group.missedIds
    : [...group.missedIds, missId];
  return saveAlphabetFoundations(store, {
    ...prev,
    groups: {
      ...prev.groups,
      [groupId]: { ...group, missedIds, updatedAt: nowIso() },
    },
  });
}

export function recordAlphabetSpeak(
  store: KeyValueStore,
  groupId: string,
  stepId: string,
  skipped: boolean,
): AlphabetFoundationsState {
  const prev = loadAlphabetFoundations(store);
  const group = prev.groups[groupId] ?? emptyGroup();
  if (skipped) {
    const skippedSpeakIds = group.skippedSpeakIds.includes(stepId)
      ? group.skippedSpeakIds
      : [...group.skippedSpeakIds, stepId];
    return saveAlphabetFoundations(store, {
      ...prev,
      groups: {
        ...prev.groups,
        [groupId]: { ...group, skippedSpeakIds, updatedAt: nowIso() },
      },
    });
  }
  const spokenStepIds = group.spokenStepIds.includes(stepId)
    ? group.spokenStepIds
    : [...group.spokenStepIds, stepId];
  return saveAlphabetFoundations(store, {
    ...prev,
    groups: {
      ...prev.groups,
      [groupId]: { ...group, spokenStepIds, updatedAt: nowIso() },
    },
  });
}

export function completeAlphabetGroup(
  store: KeyValueStore,
  groupId: string,
): AlphabetFoundationsState {
  const prev = loadAlphabetFoundations(store);
  const group = prev.groups[groupId] ?? emptyGroup();
  const def = getAlphabetGroup(groupId);
  return saveAlphabetFoundations(store, {
    ...prev,
    lastGroupId: groupId,
    lastStepIndex: def ? Math.max(0, def.steps.length - 1) : group.stepIndex,
    groups: {
      ...prev.groups,
      [groupId]: {
        ...group,
        completed: true,
        stepIndex: def ? def.steps.length : group.stepIndex,
        updatedAt: nowIso(),
      },
    },
  });
}

export function savePlacementResult(
  store: KeyValueStore,
  result: PlacementResult,
): AlphabetFoundationsState {
  const prev = loadAlphabetFoundations(store);
  return saveAlphabetFoundations(store, {
    ...prev,
    placement: result,
    lastGroupId: result.startGroupId,
    lastStepIndex: 0,
  });
}

export function markChartOpened(store: KeyValueStore): AlphabetFoundationsState {
  const prev = loadAlphabetFoundations(store);
  return saveAlphabetFoundations(store, {
    ...prev,
    chartOpenedAt: prev.chartOpenedAt ?? nowIso(),
  });
}

export function alphabetOverallProgress(state: AlphabetFoundationsState = loadAlphabetFoundations()) {
  const groups = listAlphabetGroups();
  const completed = groups.filter((g) => state.groups[g.id]?.completed).length;
  const total = groups.length;
  const started = groups.some(
    (g) => (state.groups[g.id]?.stepIndex ?? 0) > 0 || state.groups[g.id]?.completed,
  );
  return {
    completed,
    total,
    pct: total === 0 ? 0 : Math.round((completed / total) * 100),
    started,
    hasPlacement: Boolean(state.placement),
  };
}

/** A group opens once every group before it is finished or was marked familiar by the placement check. */
export function isAlphabetGroupUnlocked(
  groupId: string,
  state: AlphabetFoundationsState = loadAlphabetFoundations(),
): boolean {
  const cleared = (id: string) =>
    Boolean(state.groups[id]?.completed) || Boolean(state.placement?.familiarGroupIds.includes(id));
  const groups = listAlphabetGroups();
  const idx = groups.findIndex((g) => g.id === groupId);
  if (idx < 0) return false;
  return cleared(groupId) || groups.slice(0, idx).every((g) => cleared(g.id));
}

/**
 * Next group to open: placement start if nothing completed past it;
 * otherwise first incomplete by order; else first group for review.
 */
export function resolveAlphabetContinue(
  state: AlphabetFoundationsState = loadAlphabetFoundations(),
): { groupId: string; href: string; titleEn: string; ctaKind: "start" | "resume" | "start_next" } {
  const sorted = listAlphabetGroups();
  const lastId = state.lastGroupId;
  if (lastId) {
    const last = getAlphabetGroup(lastId);
    const prog = state.groups[lastId];
    if (last && prog && !prog.completed && prog.stepIndex > 0) {
      return {
        groupId: lastId,
        href: `/alphabet/g/${lastId}`,
        titleEn: last.titleEn,
        ctaKind: "resume",
      };
    }
  }

  const startId = state.placement?.startGroupId ?? sorted[0]!.id;
  for (const g of sorted) {
    if (g.order < (getAlphabetGroup(startId)?.order ?? 1)) {
      // Placement skipped earlier groups as familiar for written/listening — still reviewable.
      continue;
    }
    const prog = state.groups[g.id];
    if (!prog?.completed) {
      const anyProgress = (prog?.stepIndex ?? 0) > 0 || alphabetOverallProgress(state).started;
      return {
        groupId: g.id,
        href: `/alphabet/g/${g.id}`,
        titleEn: g.titleEn,
        ctaKind: anyProgress ? (prog && prog.stepIndex > 0 ? "resume" : "start_next") : "start",
      };
    }
  }

  const first = sorted.find((g) => !state.groups[g.id]?.completed) ?? sorted[0]!;
  return {
    groupId: first.id,
    href: `/alphabet/g/${first.id}`,
    titleEn: first.titleEn,
    ctaKind: "start_next",
  };
}

export function isAlphabetFresh(state: AlphabetFoundationsState = loadAlphabetFoundations()): boolean {
  const prog = alphabetOverallProgress(state);
  return !prog.started && !prog.hasPlacement;
}
