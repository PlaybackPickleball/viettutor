import { sql } from "@/lib/db";
import type { LiveTutorConfig } from "./config";
import {
  getSession,
  markEnding,
  overdueSessions,
  recordUsage,
  settleSession,
  type SessionRow,
} from "./ledger";
import { addResponseUsage, addTranscriptionUsage, emptyUsage, usageMicros, withSideInput } from "./pricing";
import { MAX_RESPONSE_TOKENS } from "./protocol";
import { hangUp } from "./provider";

export type Sideband = {
  onEvent: (handler: (event: Record<string, unknown>) => void) => void;
  onClose: (handler: () => void) => void;
  close: () => void;
};

const TICK_MS = 2_000;
const allowedSide = new Set(["translate", "recap"]);

const watchdogs = ((globalThis as unknown as { amiTutorWatchdogs?: Map<string, () => void> }).amiTutorWatchdogs ??=
  new Map<string, () => void>());

/** Tells a watchdog in this process that its call should end now. */
export function wakeWatchdog(sessionId: string) {
  watchdogs.get(sessionId)?.();
}

type HeaderSocket = new (url: string, init: { headers: Record<string, string> }) => WebSocket;

/** A server-only connection to the same call, used to meter and police it. */
export function openSideband(config: LiveTutorConfig, callId: string): Promise<Sideband> {
  const url = `${config.baseUrl.replace(/^http/, "ws")}/realtime?call_id=${encodeURIComponent(callId)}`;
  const Socket = WebSocket as unknown as HeaderSocket;
  return new Promise((resolve, reject) => {
    const ws = new Socket(url, { headers: { Authorization: `Bearer ${config.apiKey}` } });
    const backlog: Record<string, unknown>[] = [];
    let handler: ((event: Record<string, unknown>) => void) | null = null;
    let closedHandler: (() => void) | null = null;
    let closed = false;
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("sideband timeout"));
    }, 8_000);
    ws.addEventListener("message", (msg) => {
      try {
        const event = JSON.parse(String(msg.data)) as Record<string, unknown>;
        if (handler) handler(event);
        else backlog.push(event);
      } catch {
        /* Ignore anything unreadable. */
      }
    });
    ws.addEventListener("close", () => {
      closed = true;
      clearTimeout(timer);
      reject(new Error("sideband closed"));
      closedHandler?.();
    });
    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("sideband error"));
    });
    ws.addEventListener("open", () => {
      clearTimeout(timer);
      resolve({
        onEvent(next) {
          handler = next;
          backlog.splice(0).forEach(next);
        },
        onClose(next) {
          closedHandler = next;
          if (closed) next();
        },
        close() {
          closedHandler = null;
          handler = null;
          ws.close();
        },
      });
    });
  });
}

type ResponseInfo = { id?: string; conversation_id?: string | null; metadata?: Record<string, string> | null; max_output_tokens?: unknown; output_modalities?: string[]; usage?: unknown };

/** The browser never changes the session, so a change from it ends the call. */
export function violation(event: Record<string, unknown>): string | null {
  const type = String(event.type ?? "");
  if (type === "session.updated") return "session_changed";
  if (type.startsWith("mcp_list_tools") || type.startsWith("response.mcp_call")) return "session_changed";
  if (type === "response.created") {
    const r = (event.response ?? {}) as ResponseInfo;
    const cap = r.max_output_tokens;
    if (cap === "inf" || (typeof cap === "number" && cap > MAX_RESPONSE_TOKENS)) return "session_changed";
    if (r.conversation_id === null) {
      if (!allowedSide.has(r.metadata?.topic ?? "")) return "session_changed";
      if (r.output_modalities?.includes("audio")) return "session_changed";
    }
  }
  return null;
}

/** Hangs up and settles. Leaves the row open if the hangup failed, so a sweep retries it. */
export async function endCall(config: LiveTutorConfig, session: SessionRow, reason: string) {
  await markEnding(session.id, reason);
  const fresh = (await getSession(session.id)) ?? session;
  if (fresh.status === "ended") return fresh;
  if (fresh.callId && !(await hangUp(config, fresh.callId))) return fresh;
  return settleSession(config, fresh.id, reason, null);
}

/** Holds the call open until it ends or the deadline passes, without help from the browser. */
export async function watchCall(
  config: LiveTutorConfig,
  session: SessionRow,
  side: Sideband,
  opts: { tickMs?: number } = {},
): Promise<string> {
  const tickMs = opts.tickMs ?? TICK_MS;
  let usage = emptyUsage();
  let complete = true;
  const inFlight = new Set<string>();
  let reason: string | null = null;
  let wake: () => void = () => undefined;
  let responses = 0;

  const measured = () => usageMicros(usage, config.model, config.transcribeModel);
  const stop = (why: string) => {
    reason ??= why;
    wake();
  };

  side.onEvent((event) => {
    const broken = violation(event);
    if (broken) return stop(broken);
    const response = (event.response ?? {}) as ResponseInfo;
    if (event.type === "response.created") {
      responses += 1;
      if (response.id) inFlight.add(response.id);
      // Far more replies than a conversation of this length needs.
      if (responses > 20 + (Date.now() - session.startedMs) / 1000) stop("usage_limit");
    } else if (event.type === "response.done") {
      if (response.id && !inFlight.delete(response.id)) complete = false;
      if (response.usage) {
        usage = addResponseUsage(usage, response.usage);
        if (response.conversation_id === null) usage = withSideInput(usage, response.metadata?.topic, response.usage);
      }
      else complete = false;
    } else if (event.type === "conversation.item.input_audio_transcription.completed") {
      usage = addTranscriptionUsage(usage, event.usage);
    } else {
      return;
    }
    if (measured() >= session.reservedMicros) stop("usage_limit");
  });
  let sideClosed = false;
  side.onClose(() => {
    sideClosed = true;
    stop("disconnected");
  });

  let lastSaved = -1;
  let lastWrite = 0;
  let nudged = false;
  watchdogs.set(session.id, () => {
    nudged = true;
    wake();
  });
  while (!reason) {
    const left = session.deadlineMs - Date.now();
    if (left <= 0) {
      stop("deadline");
      break;
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, Math.min(tickMs, left));
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
      if (nudged) {
        nudged = false;
        wake();
      }
    });
    if (reason) break;
    if (Date.now() >= session.deadlineMs) {
      stop("deadline");
      break;
    }
    try {
      const row = await getSession(session.id);
      if (!row || row.status !== "active") {
        stop(row?.endReason ?? "ended");
        break;
      }
      const cost = measured();
      if (cost !== lastSaved || Date.now() - lastWrite > 8_000) {
        await recordUsage(session.id, usage, cost);
        lastSaved = cost;
        lastWrite = Date.now();
      }
    } catch {
      /* Keep counting toward the deadline in memory. */
    }
  }

  watchdogs.delete(session.id);
  const why: string = (reason as string | null) ?? "ended";
  if (sideClosed && why === "disconnected") {
    // The browser closing on End is expected. Any other drop leaves the meter in doubt.
    let row = await getSession(session.id).catch(() => null);
    if (row?.status === "active") {
      await new Promise((r) => setTimeout(r, Math.min(tickMs, 800)));
      row = await getSession(session.id).catch(() => null);
    }
    if (row?.endReason !== "learner_ended") complete = false;
  }
  if (why === "session_changed") complete = false;
  if (inFlight.size > 0) complete = false;
  await recordUsage(session.id, usage, measured()).catch(() => undefined);
  const gone = await hangUp(config, session.callId!);
  side.close();
  if (gone) {
    await settleSession(config, session.id, why, { usage, complete });
  } else {
    await markEnding(session.id, why).catch(() => undefined);
  }
  return why;
}

export async function sweepOverdue(config: LiveTutorConfig, now = Date.now()): Promise<number> {
  const rows = await overdueSessions(now);
  let ended = 0;
  for (const row of rows) {
    const reason = row.deadlineMs <= now ? "deadline" : "watchdog_lost";
    if (!row.callId) {
      // A start that crashed before the provider answered. Its reserve stays charged.
      await settleSession(config, row.id, reason, null, now);
      ended += 1;
      continue;
    }
    const after = await endCall(config, row, reason);
    if (after?.status === "ended") ended += 1;
  }
  return ended;
}

/** With an external scheduler, calls start only while it has checked in recently. */
export const EXTERNAL_WATCHDOG_WINDOW_MS = 150_000;

export async function markSwept(now = Date.now()) {
  await sql(
    `insert into live_tutor_watchdog (id, swept_ms) values ('external', $1)
     on conflict (id) do update set swept_ms = excluded.swept_ms`,
    [now],
  );
}

export async function watchdogReady(config: LiveTutorConfig, now = Date.now()): Promise<boolean> {
  if (config.watchdog === "in-process") return true;
  const [row] = await sql<{ swept_ms: unknown }>("select swept_ms from live_tutor_watchdog where id = 'external'");
  return Boolean(row && now - Number(row.swept_ms) <= EXTERNAL_WATCHDOG_WINDOW_MS);
}

/**
 * Attaches the sideband once the browser has the answer, retrying briefly.
 * A call the server cannot watch is ended.
 */
export async function guardCall(
  config: LiveTutorConfig,
  session: SessionRow,
  connect: typeof openSideband = openSideband,
  opts: { tickMs?: number; retryMs?: number } = {},
): Promise<string> {
  let side: Sideband | null = null;
  for (let attempt = 0; attempt < 6 && !side; attempt += 1) {
    side = await connect(config, session.callId!).catch(() => null);
    if (!side) {
      const row = await getSession(session.id).catch(() => null);
      if (row && row.status !== "active") break;
      await new Promise((r) => setTimeout(r, opts.retryMs ?? 700));
    }
  }
  if (!side) {
    const current = await getSession(session.id).catch(() => null);
    if (current?.status === "ended") return current.endReason ?? "ended";
    await endCall(config, session, "sideband_failed");
    return "sideband_failed";
  }
  return watchCall(config, session, side, opts);
}
