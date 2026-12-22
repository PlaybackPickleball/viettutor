/** Simple process-local guards for expensive alignment jobs. */

const COOLDOWN_MS = 120_000;
let adminRunning = false;
let learnerRunning = false;
const lastBySub = new Map<string, number>();

function beginJob(
  sub: string,
  running: boolean,
): { ok: true } | { ok: false; error: string } {
  if (running) {
    return { ok: false, error: "align_busy" };
  }
  const last = lastBySub.get(sub) ?? 0;
  if (Date.now() - last < COOLDOWN_MS) {
    return { ok: false, error: "align_rate_limited" };
  }
  lastBySub.set(sub, Date.now());
  return { ok: true };
}

/** Catalog admin alignment. A learner job does not hold this lock. */
export function beginAlignJob(sub: string): { ok: true } | { ok: false; error: string } {
  const gate = beginJob(`admin:${sub}`, adminRunning);
  if (!gate.ok) return gate;
  adminRunning = true;
  return { ok: true };
}

export function endAlignJob(): void {
  adminRunning = false;
}

/** Learner auto-time. Uses its own lock so it cannot block the admin aligner. */
export function beginLearnerAlignJob(sub: string): { ok: true } | { ok: false; error: string } {
  const gate = beginJob(`learner:${sub}`, learnerRunning);
  if (!gate.ok) return gate;
  learnerRunning = true;
  return { ok: true };
}

export function endLearnerAlignJob(): void {
  learnerRunning = false;
}

/** Keep uploads modest — Demucs + align is expensive. */
export const MAX_ALIGN_UPLOAD_BYTES = 8 * 1024 * 1024;
