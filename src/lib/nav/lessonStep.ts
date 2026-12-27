/**
 * The step a learner was on, for lessons whose progress store does not keep one.
 * Alphabet, Family Inbox, Đánh Vần and guided lessons save their own steps.
 */

const KEY = "ami-lingua.lesson-step.v1";

function readAll(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function loadLessonStep(path: string, total: number): number {
  const step = readAll()[path];
  return Number.isInteger(step) && step! > 0 && step! < total ? step! : 0;
}

/** Step 0 clears the entry, so call it with 0 when the lesson is finished. */
export function saveLessonStep(path: string, step: number): void {
  const all = readAll();
  if (step > 0) all[path] = step;
  else delete all[path];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* The lesson still works, it just reopens at the start. */
  }
}
