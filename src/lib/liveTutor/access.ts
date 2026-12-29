import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { hasPostgres, sql } from "@/lib/db";
import { readCookie } from "@/lib/quickTranslate/viewer";
import { loadLiveTutorConfig, type LiveTutorConfig, type PilotInvite } from "./config";

export const ACCESS_COOKIE = "ami_tutor_access";
const ACCESS_DAYS = 30;

const sha = (value: string) => createHash("sha256").update(value).digest();
const hex = (value: string) => sha(value).toString("hex");

export function sameSecret(a: string, b: string): boolean {
  return timingSafeEqual(sha(a), sha(b));
}

const fingerprint = (invite: PilotInvite) => hex(`invite:${invite.learnerId}:${invite.code}`);

/** The spend ledger has to be durable on the published host. */
export function ledgerAvailable(): boolean {
  return hasPostgres() || !process.env.CURSOR_APP_ID?.trim();
}

export function findInvite(config: LiveTutorConfig, code: string): PilotInvite | null {
  let found: PilotInvite | null = null;
  for (const invite of config.invites) {
    if (sameSecret(invite.code, code)) found = invite;
  }
  return found;
}

export async function grantAccess(invite: PilotInvite, now = Date.now()): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await sql("delete from live_tutor_access where expires_ms < $1", [now]);
  // Keep a handful of devices per learner.
  await sql(
    `delete from live_tutor_access where learner_id = $1 and token_hash not in
      (select token_hash from live_tutor_access where learner_id = $1 order by created_ms desc limit 4)`,
    [invite.learnerId],
  );
  await sql(
    `insert into live_tutor_access (token_hash, learner_id, invite_fingerprint, created_ms, expires_ms)
     values ($1, $2, $3, $4, $5)`,
    [hex(token), invite.learnerId, fingerprint(invite), now, now + ACCESS_DAYS * 86_400_000],
  );
  return token;
}

/** The pilot learner behind this request's cookie. Revoking or changing the invite ends access. */
export async function learnerFor(request: Request, config: LiveTutorConfig, now = Date.now()) {
  const token = readCookie(request, ACCESS_COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const rows = await sql<{ learner_id: string; invite_fingerprint: string }>(
    "select learner_id, invite_fingerprint from live_tutor_access where token_hash = $1 and expires_ms > $2",
    [hex(token), now],
  );
  const row = rows[0];
  if (!row) return null;
  const invite = config.invites.find((i) => i.learnerId === row.learner_id);
  if (!invite || !sameSecret(fingerprint(invite), row.invite_fingerprint)) return null;
  return row.learner_id;
}

export async function revokeAccess(request: Request) {
  const token = readCookie(request, ACCESS_COOKIE);
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await sql("delete from live_tutor_access where token_hash = $1", [hex(token)]);
  }
}

export function accessCookie(token: string | null, request: Request): string {
  // Secure everywhere except a plain http test on this computer.
  const url = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? url.protocol.replace(":", "");
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host).split(":")[0];
  const local = proto === "http" && (host === "localhost" || host === "127.0.0.1");
  const secure = local && !process.env.CURSOR_APP_ID ? "" : "; Secure";
  const age = token ? ACCESS_DAYS * 86_400 : 0;
  return `${ACCESS_COOKIE}=${token ?? ""}; Path=/api/live-tutor; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}`;
}

/** A stable, private id for the provider's abuse checks. */
export const safetyId = (learnerId: string) => hex(`ami-live-tutor:${learnerId}`);

export function activeConfig() {
  const result = loadLiveTutorConfig();
  if (result.ok && !ledgerAvailable()) {
    return { ok: false as const, reason: "misconfigured" as const, detail: "database missing" };
  }
  return result;
}
