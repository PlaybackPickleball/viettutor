/** Sliding-window rate limit: Postgres when DATABASE_URL is set, else process-local. */

import { sql } from "@/lib/db";

type Bucket = number[];

const buckets = new Map<string, Bucket>();

function takeMemoryToken(
  key: string,
  opts: { limit: number; windowMs: number },
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - opts.windowMs;
  const prev = buckets.get(key) ?? [];
  const recent = prev.filter((t) => t >= windowStart);
  if (recent.length >= opts.limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
    buckets.set(key, recent);
    return { ok: false, retryAfterSec };
  }
  recent.push(now);
  buckets.set(key, recent);
  return { ok: true };
}

async function takeDbToken(
  key: string,
  opts: { limit: number; windowMs: number },
): Promise<{ ok: true } | { ok: false; retryAfterSec: number }> {
  const now = new Date();
  const windowMs = opts.windowMs;
  try {
    const rows = await sql<{ window_started_at: string | Date; hit_count: number }>(
      `select window_started_at, hit_count from app_rate_limits where bucket_key = $1`,
      [key],
    );
    const row = rows[0];
    if (!row) {
      await sql(
        `insert into app_rate_limits (bucket_key, window_started_at, hit_count)
         values ($1, $2, 1)
         on conflict (bucket_key) do update set
           window_started_at = excluded.window_started_at,
           hit_count = 1`,
        [key, now.toISOString()],
      );
      return { ok: true };
    }
    const started = new Date(row.window_started_at).getTime();
    if (Number.isNaN(started) || now.getTime() - started >= windowMs) {
      await sql(
        `update app_rate_limits set window_started_at = $2, hit_count = 1 where bucket_key = $1`,
        [key, now.toISOString()],
      );
      return { ok: true };
    }
    if (row.hit_count >= opts.limit) {
      const retryAfterSec = Math.max(1, Math.ceil((started + windowMs - now.getTime()) / 1000));
      return { ok: false, retryAfterSec };
    }
    await sql(`update app_rate_limits set hit_count = hit_count + 1 where bucket_key = $1`, [key]);
    return { ok: true };
  } catch {
    return takeMemoryToken(key, opts);
  }
}

export async function takeRateLimitToken(
  key: string,
  opts: { limit: number; windowMs: number },
): Promise<{ ok: true } | { ok: false; retryAfterSec: number }> {
  if (process.env.DATABASE_URL?.trim()) {
    return takeDbToken(key, opts);
  }
  return takeMemoryToken(key, opts);
}

/** Sync wrapper for call sites that have not awaited yet — prefers memory only. */
export function takeRateLimitTokenSync(
  key: string,
  opts: { limit: number; windowMs: number },
): { ok: true } | { ok: false; retryAfterSec: number } {
  return takeMemoryToken(key, opts);
}
