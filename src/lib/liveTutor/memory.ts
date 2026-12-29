import { phraseKey } from "./lessons";
import type { ScenarioId } from "./catalog";
import type { Correction } from "./recap";

/** Recurring mistakes and useful phrases the app keeps for later sessions. */
export type MemoryKind = "mistake" | "phrase";

export type MemoryItem = {
  id: string;
  kind: MemoryKind;
  said: string;
  better: string;
  why: string;
  scenario: ScenarioId;
  lessonId: string | null;
  savedAt: string;
  times: number;
};

/** What a later session may send to the tutor. No profile, no transcript. */
export type RevisitItem = { said: string; better: string; why: string };

const KEY = "ami-lingua.live-tutor-memory.v1";
export const MEMORY_LIMIT = 24;
export const REVISIT_LIMIT = 2;

const clip = (text: string, max: number) => text.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, max);

export function loadMemory(): MemoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as MemoryItem[];
    return Array.isArray(list) ? list.filter((item) => item && typeof item.better === "string") : [];
  } catch {
    return [];
  }
}

function write(list: MemoryItem[]) {
  if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(0, MEMORY_LIMIT)));
  else localStorage.removeItem(KEY);
}

export function saveMemoryItem(input: {
  kind?: MemoryKind;
  said?: string;
  better: string;
  why?: string;
  scenario: ScenarioId;
  lessonId?: string | null;
}): MemoryItem[] {
  const better = clip(input.better, 160);
  if (!better) return loadMemory();
  const said = clip(input.said ?? "", 160);
  const why = clip(input.why ?? "", 200);
  const kind = input.kind ?? (said ? "mistake" : "phrase");
  const list = loadMemory();
  const key = `${kind}:${phraseKey(better)}:${phraseKey(said)}`;
  const existing = list.find((item) => `${item.kind}:${phraseKey(item.better)}:${phraseKey(item.said)}` === key);
  if (existing) {
    existing.times += 1;
    existing.savedAt = new Date().toISOString();
    if (why) existing.why = why;
    write([existing, ...list.filter((item) => item.id !== existing.id)]);
    return loadMemory();
  }
  const next: MemoryItem = {
    id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    kind,
    said,
    better,
    why,
    scenario: input.scenario,
    lessonId: input.lessonId ?? null,
    savedAt: new Date().toISOString(),
    times: 1,
  };
  write([next, ...list]);
  return loadMemory();
}

export function saveCorrection(correction: Correction, scenario: ScenarioId, lessonId?: string | null) {
  return saveMemoryItem({
    kind: "mistake",
    said: correction.said,
    better: correction.better,
    why: correction.why,
    scenario,
    lessonId,
  });
}

export function deleteMemoryItem(id: string): MemoryItem[] {
  write(loadMemory().filter((item) => item.id !== id));
  return loadMemory();
}

export function clearMemory() {
  localStorage.removeItem(KEY);
}

/** The app, not the model, chooses what a later session revisits. */
export function revisitForSession(items: MemoryItem[] = loadMemory()): RevisitItem[] {
  return [...items]
    .sort((a, b) => b.times - a.times || b.savedAt.localeCompare(a.savedAt))
    .slice(0, REVISIT_LIMIT)
    .map((item) => ({ said: item.said, better: item.better, why: item.why }));
}

/** Accepts only a short list of phrases. Anything else is dropped. */
export function parseRevisit(raw: unknown): RevisitItem[] {
  if (!Array.isArray(raw)) return [];
  const out: RevisitItem[] = [];
  for (const row of raw.slice(0, REVISIT_LIMIT)) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const better = typeof r.better === "string" ? clip(r.better, 160) : "";
    if (!better) continue;
    const said = typeof r.said === "string" ? clip(r.said, 160) : "";
    const why = typeof r.why === "string" ? clip(r.why, 200) : "";
    if (out.some((item) => phraseKey(item.better) === phraseKey(better) && phraseKey(item.said) === phraseKey(said))) continue;
    out.push({ said, better, why });
  }
  return out;
}
