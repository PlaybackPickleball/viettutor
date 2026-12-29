import { randomUUID } from "node:crypto";
import { lockedTransaction, sql, type Sql } from "@/lib/db";
import type { LiveTutorConfig } from "./config";
import { usageMicros, type Usage } from "./pricing";

const LOCK = 7_272_905;
export const MIN_SESSION_SECONDS = 15;

export type SessionRow = {
  id: string;
  learnerId: string;
  status: "starting" | "active" | "ending" | "ended";
  model: string;
  scenario: string;
  callId: string | null;
  startedMs: number;
  deadlineMs: number;
  endedMs: number | null;
  endReason: string | null;
  reservedSeconds: number;
  usedSeconds: number | null;
  reservedMicros: number;
  billedMicros: number;
  usage: Usage | null;
  usageComplete: boolean;
};

type Raw = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);

function toRow(r: Raw): SessionRow {
  return {
    id: String(r.id),
    learnerId: String(r.learner_id),
    status: r.status as SessionRow["status"],
    model: String(r.model),
    scenario: String(r.scenario),
    callId: (r.provider_call_id as string | null) ?? null,
    startedMs: num(r.started_ms),
    deadlineMs: num(r.deadline_ms),
    endedMs: r.ended_ms == null ? null : num(r.ended_ms),
    endReason: (r.end_reason as string | null) ?? null,
    reservedSeconds: num(r.reserved_seconds),
    usedSeconds: r.used_seconds == null ? null : num(r.used_seconds),
    reservedMicros: num(r.reserved_micros),
    billedMicros: num(r.billed_micros),
    usage: (r.usage as Usage | null) ?? null,
    usageComplete: Boolean(r.usage_complete),
  };
}

export function periods(now: number) {
  const day = new Date(now).toISOString().slice(0, 10);
  return { day, month: day.slice(0, 7) };
}

async function learnerToday(q: Sql, learnerId: string, day: string) {
  const [row] = await q<{ seconds: unknown; starts: unknown }>(
    `select coalesce(sum(case when status = 'ended' then coalesce(used_seconds, 0) else reserved_seconds end), 0) as seconds,
            count(*) as starts
     from live_tutor_sessions where learner_id = $1 and day_utc = $2`,
    [learnerId, day],
  );
  return { seconds: num(row?.seconds), starts: num(row?.starts) };
}

async function spent(q: Sql, day: string, month: string) {
  const [row] = await q<{ daily: unknown; monthly: unknown; open: unknown }>(
    `select coalesce(sum(billed_micros) filter (where day_utc = $1), 0) as daily,
            coalesce(sum(billed_micros) filter (where month_utc = $2), 0) as monthly,
            count(*) filter (where status <> 'ended') as open
     from live_tutor_sessions where month_utc = $2 or status <> 'ended'`,
    [day, month],
  );
  return { daily: num(row?.daily), monthly: num(row?.monthly), open: num(row?.open) };
}

async function openFor(q: Sql, learnerId: string): Promise<SessionRow | null> {
  const [row] = await q<Raw>("select * from live_tutor_sessions where learner_id = $1 and status <> 'ended'", [
    learnerId,
  ]);
  return row ? toRow(row) : null;
}

const reserveFor = (config: LiveTutorConfig, seconds: number) =>
  Math.ceil((config.reserveMicrosPerMinute * seconds) / 60);

export type Refusal = "learner_quota" | "budget" | "active_session" | "busy";

type Limits = Pick<
  LiveTutorConfig,
  | "dailySeconds"
  | "maxSessionSeconds"
  | "maxStartsPerDay"
  | "maxConcurrent"
  | "dailyBudgetMicros"
  | "monthlyBudgetMicros"
  | "reserveMicrosPerMinute"
  | "model"
>;

async function evaluate(q: Sql, config: Limits, learnerId: string, now: number) {
  const { day, month } = periods(now);
  const mine = await learnerToday(q, learnerId, day);
  const global = await spent(q, day, month);
  const open = await openFor(q, learnerId);
  const remainingSeconds = Math.max(0, config.dailySeconds - mine.seconds);
  let seconds = Math.min(remainingSeconds, config.maxSessionSeconds);
  const budgetLeft = Math.min(config.dailyBudgetMicros - global.daily, config.monthlyBudgetMicros - global.monthly);
  const minimum = Math.min(MIN_SESSION_SECONDS, config.maxSessionSeconds);

  let refusal: Refusal | null = null;
  if (open) refusal = "active_session";
  else if (remainingSeconds < minimum || mine.starts >= config.maxStartsPerDay) refusal = "learner_quota";
  else {
    const affordable = Math.floor((Math.max(0, budgetLeft) * 60) / config.reserveMicrosPerMinute);
    if (affordable < minimum) refusal = "budget";
    else if (global.open >= config.maxConcurrent) refusal = "busy";
    seconds = Math.min(seconds, affordable);
  }
  return { day, month, open, remainingSeconds, seconds, refusal };
}

export async function allowance(config: LiveTutorConfig, learnerId: string, now = Date.now()) {
  const e = await evaluate(sql, config, learnerId, now);
  return {
    dailySeconds: config.dailySeconds,
    remainingSeconds: e.remainingSeconds,
    nextSessionSeconds: e.refusal ? 0 : e.seconds,
    blocked: e.refusal,
    activeSessionId: e.open?.id ?? null,
  };
}

/** Checks every limit and reserves this session's time and money as one step. */
export async function reserveSession(
  config: LiveTutorConfig,
  learnerId: string,
  scenario: string,
  now = Date.now(),
): Promise<{ ok: true; session: SessionRow } | { ok: false; reason: Refusal }> {
  return lockedTransaction(LOCK, async (tx) => {
    const e = await evaluate(tx, config, learnerId, now);
    if (e.refusal) return { ok: false as const, reason: e.refusal };
    const micros = reserveFor(config, e.seconds);
    const [row] = await tx<Raw>(
      `insert into live_tutor_sessions
        (id, learner_id, day_utc, month_utc, status, model, scenario, started_ms, deadline_ms,
         reserved_seconds, reserved_micros, billed_micros)
       values ($1, $2, $3, $4, 'starting', $5, $6, $7, $8, $9, $10, $10) returning *`,
      [randomUUID(), learnerId, e.day, e.month, config.model, scenario, now, now + e.seconds * 1000, e.seconds, micros],
    );
    return { ok: true as const, session: toRow(row!) };
  });
}

export async function getSession(id: string): Promise<SessionRow | null> {
  const [row] = await sql<Raw>("select * from live_tutor_sessions where id = $1", [id]);
  return row ? toRow(row) : null;
}

/** Stores the provider call id. The clock starts once the call exists. */
export async function activateSession(id: string, callId: string, now = Date.now()): Promise<SessionRow | null> {
  const [row] = await sql<Raw>(
    `update live_tutor_sessions
     set status = 'active', provider_call_id = $2, started_ms = $3,
         deadline_ms = $3 + reserved_seconds::bigint * 1000, watchdog_ms = $3
     where id = $1 and status = 'starting' returning *`,
    [id, callId, now],
  );
  return row ? toRow(row) : null;
}

/**
 * The provider refused to create the call, so nothing was spent.
 * The row stays to count toward the daily start limit.
 */
export async function abandonSession(id: string, reason: string, keepReserve = false, now = Date.now()) {
  await lockedTransaction(LOCK, (tx) =>
    tx(
      `update live_tutor_sessions set status = 'ended', ended_ms = $2, end_reason = $3, used_seconds = 0,
         billed_micros = case when $4 then reserved_micros else 0 end
       where id = $1 and status in ('starting', 'ending') and provider_call_id is null`,
      [id, now, reason, keepReserve],
    ),
  );
}

export async function recordUsage(id: string, usage: Usage, measuredMicros: number, now = Date.now()) {
  await sql(
    `update live_tutor_sessions
     set usage = $2::jsonb, watchdog_ms = $3, billed_micros = greatest(billed_micros, $4::bigint)
     where id = $1 and status <> 'ended'`,
    [id, JSON.stringify(usage), now, measuredMicros],
  );
}

/** Marks a call as closing so only its owner or the watchdog winds it down. */
export async function markEnding(id: string, reason: string): Promise<void> {
  await sql(
    `update live_tutor_sessions set status = 'ending', end_reason = coalesce(end_reason, $2)
     where id = $1 and status in ('starting', 'active')`,
    [id, reason],
  );
}

/**
 * Settles a finished call. Measured usage replaces the reservation only when the
 * server watched the whole call. Otherwise the full reservation stays charged.
 */
export async function settleSession(
  config: LiveTutorConfig,
  id: string,
  reason: string,
  observed: { usage: Usage; complete: boolean } | null,
  now = Date.now(),
): Promise<SessionRow | null> {
  return lockedTransaction(LOCK, async (tx) => {
    const [raw] = await tx<Raw>("select * from live_tutor_sessions where id = $1", [id]);
    if (!raw) return null;
    const row = toRow(raw);
    if (row.status === "ended") return row;
    const usage = observed?.usage ?? row.usage;
    const complete = observed?.complete ?? false;
    const measured = usage ? usageMicros(usage, row.model, config.transcribeModel) : 0;
    const billed = complete ? measured : Math.max(measured, row.reservedMicros, row.billedMicros);
    const used = Math.min(row.reservedSeconds, Math.max(0, Math.ceil((now - row.startedMs) / 1000)));
    const [done] = await tx<Raw>(
      `update live_tutor_sessions
       set status = 'ended', ended_ms = $2, end_reason = coalesce(end_reason, $3), used_seconds = $4,
           billed_micros = $5, usage = $6::jsonb, usage_complete = $7
       where id = $1 returning *`,
      [id, now, reason, used, billed, usage ? JSON.stringify(usage) : null, complete],
    );
    return toRow(done!);
  });
}

/** Calls more than 5 s past their deadline, or whose watchdog has gone quiet, or that never started. */
export async function overdueSessions(now = Date.now()): Promise<SessionRow[]> {
  const rows = await sql<Raw>(
    `select * from live_tutor_sessions
     where status <> 'ended' and (
       deadline_ms <= $1::bigint - 5000
       or (status = 'starting' and started_ms < $1::bigint - 60000)
       or (status <> 'starting' and coalesce(watchdog_ms, started_ms) < $1::bigint - 30000)
     ) limit 50`,
    [now],
  );
  return rows.map(toRow);
}
