import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { sql } from "@/lib/db";
import {
  billingDayUtc,
  billingPeriodUtc,
  estimateTranslateCostUsd,
  translationDailyUserCharLimit,
  translationMonthlyCharLimit,
} from "./limits";
import type { TranslateLang } from "./translateText";

function translationCacheKey(args: {
  scope: string;
  text: string;
  source: TranslateLang;
  target: TranslateLang;
  context?: string;
}): string {
  const context = args.context && args.context !== "neutral" ? args.context : "";
  const material = `${args.scope}\n${args.source}\n${args.target}\n${context}\n${args.text}`;
  return createHash("sha256").update(material, "utf8").digest("hex");
}

export type CacheScope = { kind: "public" } | { kind: "viewer"; viewerKey: string };

function scopeId(scope: CacheScope): string {
  return scope.kind === "public" ? "public" : `viewer:${scope.viewerKey}`;
}

let schemaReady: Promise<void> | undefined;

/** PGlite loads migrations at process start; apply this file if the process started earlier. */
export async function ensureTranslateSchema(): Promise<void> {
  schemaReady ??= (async () => {
    const sqlText = await readFile("migrations/004_quick_translate.sql", "utf8");
    for (const statement of sqlText.split(";").map((part) => part.trim()).filter(Boolean)) {
      await sql(statement);
    }
  })().catch((error: unknown) => {
    schemaReady = undefined;
    throw error;
  });
  await schemaReady;
}

export async function readTranslationCache(args: {
  scope: CacheScope;
  text: string;
  source: TranslateLang;
  target: TranslateLang;
  context?: string;
}): Promise<string | null> {
  await ensureTranslateSchema();
  const cacheKey = translationCacheKey({
    scope: scopeId(args.scope),
    text: args.text,
    source: args.source,
    target: args.target,
    context: args.context,
  });
  const rows = await sql<{ translation: string }>(
    `select translation from translation_cache where cache_key = $1`,
    [cacheKey],
  );
  const translation = rows[0]?.translation?.trim();
  return translation || null;
}

export async function writeTranslationCache(args: {
  scope: CacheScope;
  text: string;
  source: TranslateLang;
  target: TranslateLang;
  translation: string;
  context?: string;
}): Promise<void> {
  await ensureTranslateSchema();
  const cacheKey = translationCacheKey({
    scope: scopeId(args.scope),
    text: args.text,
    source: args.source,
    target: args.target,
    context: args.context,
  });
  await sql(
    `insert into translation_cache
      (cache_key, scope, source_lang, target_lang, source_text, translation)
     values ($1, $2, $3, $4, $5, $6)
     on conflict (cache_key) do update set translation = excluded.translation`,
    [cacheKey, scopeId(args.scope), args.source, args.target, args.text, args.translation],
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

async function ensureDaily(day: string, viewerKey: string): Promise<void> {
  await sql(
    `insert into translation_usage_daily (day, viewer_key)
     values ($1, $2)
     on conflict (day, viewer_key) do nothing`,
    [day, viewerKey],
  );
}

export async function recordTranslateOutcome(
  kind: "cache" | "local" | "google",
): Promise<void> {
  await ensureTranslateSchema();
  const period = billingPeriodUtc();
  await ensureMonthly(period);
  if (kind === "cache") {
    await sql(
      `update translation_usage_monthly
       set cache_hits = cache_hits + 1,
           total_requests = total_requests + 1,
           updated_at = now()
       where period = $1`,
      [period],
    );
    return;
  }
  if (kind === "local") {
    await sql(
      `update translation_usage_monthly
       set local_hits = local_hits + 1,
           total_requests = total_requests + 1,
           updated_at = now()
       where period = $1`,
      [period],
    );
    return;
  }
  await sql(
    `update translation_usage_monthly
     set total_requests = total_requests + 1,
         updated_at = now()
     where period = $1`,
    [period],
  );
}

export type ReserveResult =
  | { ok: true; period: string; day: string; chars: number }
  | { ok: false; reason: "monthly" | "daily" };

/**
 * Atomically reserve Google characters before the provider call.
 * Cached and local dictionary hits must not call this.
 */
export async function reserveGoogleChars(
  viewerKey: string,
  chars: number,
): Promise<ReserveResult> {
  await ensureTranslateSchema();
  const period = billingPeriodUtc();
  const day = billingDayUtc();
  const monthlyLimit = translationMonthlyCharLimit();
  const dailyLimit = translationDailyUserCharLimit();
  await ensureMonthly(period);
  await ensureDaily(day, viewerKey);

  const daily = await sql<{ google_chars: number }>(
    `update translation_usage_daily
     set google_chars = google_chars + $3,
         updated_at = now()
     where day = $1 and viewer_key = $2 and google_chars + $3 <= $4
     returning google_chars`,
    [day, viewerKey, chars, dailyLimit],
  );
  if (!daily[0]) return { ok: false, reason: "daily" };

  const monthly = await sql<{ google_chars: number }>(
    `update translation_usage_monthly
     set google_chars = google_chars + $2,
         google_requests = google_requests + 1,
         updated_at = now()
     where period = $1 and google_chars + $2 <= $3
     returning google_chars`,
    [period, chars, monthlyLimit],
  );
  if (!monthly[0]) {
    await sql(
      `update translation_usage_daily
       set google_chars = greatest(google_chars - $3, 0),
           updated_at = now()
       where day = $1 and viewer_key = $2`,
      [day, viewerKey, chars],
    );
    return { ok: false, reason: "monthly" };
  }

  return { ok: true, period, day, chars };
}

/** Daily character budget only. Used for the network address so a new cookie cannot reset it. */
export async function reserveDailyChars(
  viewerKey: string,
  chars: number,
): Promise<{ ok: true; day: string; chars: number } | { ok: false }> {
  await ensureTranslateSchema();
  const day = billingDayUtc();
  const dailyLimit = translationDailyUserCharLimit();
  await ensureDaily(day, viewerKey);
  const daily = await sql<{ google_chars: number }>(
    `update translation_usage_daily
     set google_chars = google_chars + $3,
         updated_at = now()
     where day = $1 and viewer_key = $2 and google_chars + $3 <= $4
     returning google_chars`,
    [day, viewerKey, chars, dailyLimit],
  );
  if (!daily[0]) return { ok: false };
  return { ok: true, day, chars };
}

export async function releaseDailyChars(
  viewerKey: string,
  reservation: { day: string; chars: number },
): Promise<void> {
  await ensureTranslateSchema();
  await sql(
    `update translation_usage_daily
     set google_chars = greatest(google_chars - $3, 0),
         updated_at = now()
     where day = $1 and viewer_key = $2`,
    [reservation.day, viewerKey, reservation.chars],
  );
}

export async function releaseGoogleChars(
  viewerKey: string,
  reservation: { period: string; day: string; chars: number },
): Promise<void> {
  await ensureTranslateSchema();
  await sql(
    `update translation_usage_daily
     set google_chars = greatest(google_chars - $3, 0),
         updated_at = now()
     where day = $1 and viewer_key = $2`,
    [reservation.day, viewerKey, reservation.chars],
  );
  await sql(
    `update translation_usage_monthly
     set google_chars = greatest(google_chars - $2, 0),
         google_requests = greatest(google_requests - 1, 0),
         updated_at = now()
     where period = $1`,
    [reservation.period, reservation.chars],
  );
}

export type TranslationUsageSnapshot = {
  period: string;
  charactersTranslated: number;
  monthlyLimit: number;
  remainingCharacters: number;
  totalRequests: number;
  cachedTranslations: number;
  cacheHitRate: number;
  estimatedCostUsd: number;
  googleRequests: number;
  localHits: number;
};

export async function readTranslationUsage(): Promise<TranslationUsageSnapshot> {
  await ensureTranslateSchema();
  const period = billingPeriodUtc();
  await ensureMonthly(period);
  const rows = await sql<{
    google_chars: number;
    google_requests: number;
    cache_hits: number;
    local_hits: number;
    total_requests: number;
  }>(
    `select google_chars, google_requests, cache_hits, local_hits, total_requests
     from translation_usage_monthly where period = $1`,
    [period],
  );
  const row = rows[0];
  const charactersTranslated = Number(row?.google_chars ?? 0);
  const monthlyLimit = translationMonthlyCharLimit();
  const totalRequests = Number(row?.total_requests ?? 0);
  const cachedTranslations = Number(row?.cache_hits ?? 0);
  return {
    period,
    charactersTranslated,
    monthlyLimit,
    remainingCharacters: Math.max(0, monthlyLimit - charactersTranslated),
    totalRequests,
    cachedTranslations,
    cacheHitRate: totalRequests > 0 ? cachedTranslations / totalRequests : 0,
    estimatedCostUsd: estimateTranslateCostUsd(charactersTranslated),
    googleRequests: Number(row?.google_requests ?? 0),
    localHits: Number(row?.local_hits ?? 0),
  };
}
