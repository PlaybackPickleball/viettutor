/** Caps what one response can cost. Conversation replies stay shorter than recap answers. */
export const MAX_RESPONSE_TOKENS = 1200;
export const CONVERSATION_MAX_TOKENS = 420;

export type TutorErrorCode =
  | "disabled"
  | "missing_key"
  | "unauthorized"
  | "forbidden"
  | "invalid_invite"
  | "rate_limited"
  | "invalid"
  | "learner_quota"
  | "budget"
  | "active_session"
  | "busy"
  | "provider_rejected"
  | "provider_unavailable"
  | "unavailable";

export type Allowance = {
  dailySeconds: number;
  remainingSeconds: number;
  nextSessionSeconds: number;
  blocked: "learner_quota" | "budget" | "active_session" | "busy" | null;
  activeSessionId: string | null;
};

export type TutorStatus =
  | { available: false; reason: "disabled" | "missing_key" | "unavailable" }
  | { available: true; authorized: false; dailySeconds: number }
  | { available: true; authorized: true; allowance: Allowance };

export type StartedSession = { sessionId: string; sdp: string; seconds: number };

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function minutesLabel(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s === 0) return "0 min";
  if (s < 60) return `${s} sec`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${m} min ${rest} sec` : `${m} min`;
}
