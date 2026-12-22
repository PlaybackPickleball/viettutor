import { sql } from "@/lib/db";
import {
  billingDayUtc,
  billingPeriodUtc,
  translationMonthlyCharLimit,
} from "@/lib/quickTranslate/limits";
import { ensureTranslateSchema } from "@/lib/quickTranslate/translateStore";
import type { ImportedTranslateLine } from "./importedLineTranslate";

/** Enough for several imported songs, including word and phrase glosses. */
export const MY_KARAOKE_TRANSLATE_VIEWER_CHARS_PER_DAY = 30_000;
/** First batches from browsers that have not stored the viewer cookie yet. */
export const MY_KARAOKE_TRANSLATE_UNBOUND_CHARS_PER_DAY = 40_000;
export const MY_KARAOKE_TRANSLATE_GLOBAL_CHARS_PER_DAY = 80_000;

export const MY_KARAOKE_TRANSLATE_GLOBAL_KEY = "mk:global";
export const MY_KARAOKE_TRANSLATE_UNBOUND_KEY = "mk:unbound";

function normalizeKey(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").trim();
}

/**
 * Upper bound on Google characters for one lyric batch.
 * Duplicate lines are counted once. Each token is counted so gloss calls stay inside the reservation.
 */
export function importedTranslateBillableChars(lines: ImportedTranslateLine[]): number {
  const seenLines = new Set<string>();
  let chars = 0;
  for (const line of lines) {
    const text = normalizeKey(line.textVi);
    if (text && !seenLines.has(text)) {
      seenLines.add(text);
      chars += text.length;
    }
    for (const token of line.tokens) {
      const piece = normalizeKey(token);
      if (piece) chars += piece.length;
    }
  }
  return Math.max(1, chars);
}

async function ensureDaily(day: string, viewerKey: string): Promise<void> {
  await sql(
    `insert into translation_usage_daily (day, viewer_key, google_chars)
     values ($1, $2, 0)
     on conflict (day, viewer_key) do nothing`,
    [day, viewerKey],
  );
}

async function ensureMonthly(period: string): Promise<void> {
  await sql(
    `insert into translation_usage_monthly (period)
     values ($1)
     on conflict (period) do nothing`,
    [period],
  );
}

async function addDaily(day: string, viewerKey: string, chars: number, limit: number): Promise<boolean> {
  await ensureDaily(day, viewerKey);
  const rows = await sql<{ google_chars: number }>(
    `update translation_usage_daily
     set google_chars = google_chars + $3,
         updated_at = now()
     where day = $1 and viewer_key = $2 and google_chars + $3 <= $4
     returning google_chars`,
    [day, viewerKey, chars, limit],
  );
  return Boolean(rows[0]);
}

async function subDaily(day: string, viewerKey: string, chars: number): Promise<void> {
  await sql(
    `update translation_usage_daily
     set google_chars = greatest(google_chars - $3, 0),
         updated_at = now()
     where day = $1 and viewer_key = $2`,
    [day, viewerKey, chars],
  );
}

export type KaraokeTranslateReservation = {
  day: string;
  period: string;
  chars: number;
  viewerKey: string;
  unbound: boolean;
};

export async function reserveKaraokeTranslateChars(args: {
  viewerKey: string;
  chars: number;
  unbound: boolean;
}): Promise<{ ok: true; reservation: KaraokeTranslateReservation } | { ok: false }> {
  await ensureTranslateSchema();
  const day = billingDayUtc();
  const period = billingPeriodUtc();
  const viewerKey = `mk:${args.viewerKey}`;
  const chars = Math.max(1, Math.floor(args.chars));

  if (!(await addDaily(day, viewerKey, chars, MY_KARAOKE_TRANSLATE_VIEWER_CHARS_PER_DAY))) {
    return { ok: false };
  }
  if (args.unbound) {
    if (!(await addDaily(day, MY_KARAOKE_TRANSLATE_UNBOUND_KEY, chars, MY_KARAOKE_TRANSLATE_UNBOUND_CHARS_PER_DAY))) {
      await subDaily(day, viewerKey, chars);
      return { ok: false };
    }
  }
  if (!(await addDaily(day, MY_KARAOKE_TRANSLATE_GLOBAL_KEY, chars, MY_KARAOKE_TRANSLATE_GLOBAL_CHARS_PER_DAY))) {
    await subDaily(day, viewerKey, chars);
    if (args.unbound) await subDaily(day, MY_KARAOKE_TRANSLATE_UNBOUND_KEY, chars);
    return { ok: false };
  }

  await ensureMonthly(period);
  const monthly = await sql<{ google_chars: number }>(
    `update translation_usage_monthly
     set google_chars = google_chars + $2,
         google_requests = google_requests + 1,
         updated_at = now()
     where period = $1 and google_chars + $2 <= $3
     returning google_chars`,
    [period, chars, translationMonthlyCharLimit()],
  );
  if (!monthly[0]) {
    await subDaily(day, viewerKey, chars);
    if (args.unbound) await subDaily(day, MY_KARAOKE_TRANSLATE_UNBOUND_KEY, chars);
    await subDaily(day, MY_KARAOKE_TRANSLATE_GLOBAL_KEY, chars);
    return { ok: false };
  }

  return {
    ok: true,
    reservation: { day, period, chars, viewerKey, unbound: args.unbound },
  };
}

export async function releaseKaraokeTranslateChars(
  reservation: KaraokeTranslateReservation,
): Promise<void> {
  await ensureTranslateSchema();
  await subDaily(reservation.day, reservation.viewerKey, reservation.chars);
  if (reservation.unbound) {
    await subDaily(reservation.day, MY_KARAOKE_TRANSLATE_UNBOUND_KEY, reservation.chars);
  }
  await subDaily(reservation.day, MY_KARAOKE_TRANSLATE_GLOBAL_KEY, reservation.chars);
  await sql(
    `update translation_usage_monthly
     set google_chars = greatest(google_chars - $2, 0),
         google_requests = greatest(google_requests - 1, 0),
         updated_at = now()
     where period = $1`,
    [reservation.period, reservation.chars],
  );
}
