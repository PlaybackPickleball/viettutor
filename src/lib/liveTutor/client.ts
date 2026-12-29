import type { SessionSetup } from "./catalog";
import type { RevisitItem } from "./memory";
import type { StartedSession, TutorErrorCode, TutorStatus } from "./protocol";

export type ClientError = TutorErrorCode | "network";

export async function tutorRequest<T>(
  path: string,
  init: { method?: string; body?: unknown; keepalive?: boolean } = {},
): Promise<{ ok: true; data: T } | { ok: false; code: ClientError }> {
  try {
    const res = await fetch(`/api/live-tutor/${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      cache: "no-store",
      keepalive: init.keepalive,
      ...(init.body === undefined
        ? {}
        : { headers: { "content-type": "application/json" }, body: JSON.stringify(init.body) }),
    });
    const json = (await res.json().catch(() => null)) as ({ ok?: boolean; code?: TutorErrorCode } & T) | null;
    if (res.ok && json?.ok) return { ok: true, data: json };
    return { ok: false, code: json?.code ?? "unavailable" };
  } catch {
    return { ok: false, code: "network" };
  }
}

export async function fetchTutorStatus(): Promise<TutorStatus | { available: false; reason: "network" }> {
  const res = await tutorRequest<{ status: TutorStatus }>("status");
  if (res.ok) return res.data.status;
  return { available: false, reason: res.code === "network" ? "network" : "unavailable" };
}

export async function startTutorSession(setup: SessionSetup, sdp: string, revisit: RevisitItem[] = []) {
  return tutorRequest<{ session: StartedSession }>("session", { body: { setup, sdp, consent: true, revisit } });
}

export function endTutorSession(sessionId: string) {
  return tutorRequest<{ usedSeconds: number }>("session/end", { body: { sessionId }, keepalive: true });
}
