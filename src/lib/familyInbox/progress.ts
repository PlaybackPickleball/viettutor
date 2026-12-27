/**
 * Family Inbox progress — separate from alphabet / guided / Đánh Vần.
 * No duplicate XP stamps; fictional inbox only (never real send).
 */

import type { KeyValueStore } from "@/lib/experience/store";
import { browserStore } from "@/lib/experience/store";
import { getInboxMission, listInboxMissions } from "./missions";

export const FAMILY_INBOX_KEY = "ami-lingua.family-inbox.v1";

export type MissionProgress = {
  completed: boolean;
  /** hear | understand | decode | reply | transfer | done */
  step: "hear" | "understand" | "decode" | "reply" | "transfer" | "done";
  transferDone: boolean;
  completedAt: string | null;
  /** Delayed review due (ISO date YYYY-MM-DD) after first complete. */
  reviewDueDate: string | null;
  reviewedAt: string | null;
  updatedAt: string;
};

export type FamilyInboxState = {
  version: 1;
  /** Heritage vs brand-new Home path choice. */
  pathChoice: "heritage" | "brand_new" | null;
  missions: Record<string, MissionProgress>;
  lastMissionId: string | null;
  updatedAt: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyMission(): MissionProgress {
  return {
    completed: false,
    step: "hear",
    transferDone: false,
    completedAt: null,
    reviewDueDate: null,
    reviewedAt: null,
    updatedAt: nowIso(),
  };
}

export function defaultFamilyInbox(): FamilyInboxState {
  const missions: Record<string, MissionProgress> = {};
  for (const m of listInboxMissions()) {
    missions[m.id] = emptyMission();
  }
  return {
    version: 1,
    pathChoice: null,
    missions,
    lastMissionId: null,
    updatedAt: nowIso(),
  };
}

export function parseFamilyInbox(raw: string | null): FamilyInboxState {
  const base = defaultFamilyInbox();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<FamilyInboxState>;
    if (parsed.version !== 1) return base;
    const missions: Record<string, MissionProgress> = { ...base.missions };
    for (const [id, m] of Object.entries(parsed.missions ?? {})) {
      missions[id] = { ...emptyMission(), ...m };
    }
    return {
      version: 1,
      pathChoice:
        parsed.pathChoice === "heritage" || parsed.pathChoice === "brand_new"
          ? parsed.pathChoice
          : null,
      missions,
      lastMissionId: typeof parsed.lastMissionId === "string" ? parsed.lastMissionId : null,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : nowIso(),
    };
  } catch {
    return base;
  }
}

export function loadFamilyInbox(store: KeyValueStore = browserStore()): FamilyInboxState {
  return parseFamilyInbox(store.getItem(FAMILY_INBOX_KEY));
}

export function saveFamilyInbox(
  store: KeyValueStore,
  state: FamilyInboxState,
): FamilyInboxState {
  const next = { ...state, version: 1 as const, updatedAt: nowIso() };
  store.setItem(FAMILY_INBOX_KEY, JSON.stringify(next));
  return next;
}

export function setInboxPathChoice(
  store: KeyValueStore,
  choice: "heritage" | "brand_new",
): FamilyInboxState {
  const prev = loadFamilyInbox(store);
  return saveFamilyInbox(store, { ...prev, pathChoice: choice });
}

export function touchInboxMission(
  store: KeyValueStore,
  missionId: string,
  step: MissionProgress["step"],
): FamilyInboxState {
  const prev = loadFamilyInbox(store);
  const m = prev.missions[missionId] ?? emptyMission();
  return saveFamilyInbox(store, {
    ...prev,
    lastMissionId: missionId,
    missions: {
      ...prev.missions,
      [missionId]: { ...m, step, updatedAt: nowIso() },
    },
  });
}

export function completeInboxMission(
  store: KeyValueStore,
  missionId: string,
): FamilyInboxState {
  const prev = loadFamilyInbox(store);
  const m = prev.missions[missionId] ?? emptyMission();
  if (m.completed) {
    // No duplicate XP / re-complete stamp — just refresh last pointer.
    return saveFamilyInbox(store, {
      ...prev,
      lastMissionId: missionId,
      missions: {
        ...prev.missions,
        [missionId]: { ...m, step: "done", updatedAt: nowIso() },
      },
    });
  }
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const reviewDueDate = tomorrow.toISOString().slice(0, 10);
  return saveFamilyInbox(store, {
    ...prev,
    lastMissionId: missionId,
    missions: {
      ...prev.missions,
      [missionId]: {
        ...m,
        completed: true,
        step: "done",
        completedAt: nowIso(),
        reviewDueDate,
        updatedAt: nowIso(),
      },
    },
  });
}

export function markInboxTransferDone(store: KeyValueStore, missionId: string): FamilyInboxState {
  const prev = loadFamilyInbox(store);
  const m = prev.missions[missionId] ?? emptyMission();
  return saveFamilyInbox(store, {
    ...prev,
    missions: {
      ...prev.missions,
      [missionId]: { ...m, transferDone: true, updatedAt: nowIso() },
    },
  });
}

export function markInboxReviewed(store: KeyValueStore, missionId: string): FamilyInboxState {
  const prev = loadFamilyInbox(store);
  const m = prev.missions[missionId] ?? emptyMission();
  return saveFamilyInbox(store, {
    ...prev,
    missions: {
      ...prev.missions,
      [missionId]: { ...m, reviewedAt: nowIso(), reviewDueDate: null, updatedAt: nowIso() },
    },
  });
}

/** Learner asked to see the message again: due tomorrow. */
export function rescheduleInboxReview(store: KeyValueStore, missionId: string): FamilyInboxState {
  const prev = loadFamilyInbox(store);
  const m = prev.missions[missionId] ?? emptyMission();
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return saveFamilyInbox(store, {
    ...prev,
    missions: {
      ...prev.missions,
      [missionId]: {
        ...m,
        reviewedAt: null,
        reviewDueDate: tomorrow.toISOString().slice(0, 10),
        updatedAt: nowIso(),
      },
    },
  });
}

export function inboxOverall(state: FamilyInboxState = loadFamilyInbox()) {
  const all = listInboxMissions();
  const completed = all.filter((m) => state.missions[m.id]?.completed).length;
  return {
    completed,
    total: all.length,
    pct: all.length === 0 ? 0 : Math.round((completed / all.length) * 100),
    started: Boolean(state.lastMissionId) || completed > 0,
    pathChoice: state.pathChoice,
  };
}

export function inboxReviewDue(
  state: FamilyInboxState = loadFamilyInbox(),
  today: string = todayKey(),
): { missionId: string; titleEn: string }[] {
  const due: { missionId: string; titleEn: string }[] = [];
  for (const m of listInboxMissions()) {
    const p = state.missions[m.id];
    if (p?.completed && p.reviewDueDate && p.reviewDueDate <= today && !p.reviewedAt) {
      due.push({ missionId: m.id, titleEn: m.titleEn });
    }
  }
  return due;
}

export function resolveInboxContinue(
  state: FamilyInboxState = loadFamilyInbox(),
): {
  missionId: string;
  href: string;
  titleEn: string;
  ctaKind: "start" | "resume" | "start_next";
} {
  const sorted = listInboxMissions();
  if (state.lastMissionId) {
    const last = getInboxMission(state.lastMissionId);
    const prog = state.missions[state.lastMissionId];
    if (last && prog && !prog.completed && prog.step !== "hear") {
      return {
        missionId: last.id,
        href: `/family-inbox/m/${last.id}`,
        titleEn: last.titleEn,
        ctaKind: "resume",
      };
    }
  }
  for (const m of sorted) {
    if (!state.missions[m.id]?.completed) {
      const prog = state.missions[m.id];
      const any = inboxOverall(state).started;
      return {
        missionId: m.id,
        href: `/family-inbox/m/${m.id}`,
        titleEn: m.titleEn,
        ctaKind: prog && prog.step !== "hear" ? "resume" : any ? "start_next" : "start",
      };
    }
  }
  const first = sorted[0]!;
  return {
    missionId: first.id,
    href: `/family-inbox/m/${first.id}`,
    titleEn: first.titleEn,
    ctaKind: "start_next",
  };
}
