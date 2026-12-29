import { accessCookie, findInvite, grantAccess, revokeAccess } from "@/lib/liveTutor/access";
import { configOrFail, fail, ok, readJson, sameSite } from "@/lib/liveTutor/http";
import { translateIpKey } from "@/lib/quickTranslate/viewer";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";

/** Exchanges a pilot invite code for a cookie that belongs to that one learner. */
export async function POST(request: Request) {
  if (!sameSite(request)) return fail("forbidden", 403);
  const config = configOrFail();
  if (config instanceof Response) return config;

  const ip = translateIpKey(request);
  const perIp = await takeRateLimitToken(`lt-invite:${ip}`, { limit: 8, windowMs: 15 * 60_000 });
  if (!perIp.ok) return fail("rate_limited", 429);
  const overall = await takeRateLimitToken("lt-invite:all", { limit: 120, windowMs: 15 * 60_000 });
  if (!overall.ok) return fail("rate_limited", 429);

  const body = await readJson(request, 1_000);
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!code) return fail("invalid", 400);
  const invite = findInvite(config, code);
  if (!invite) return fail("invalid_invite", 401);
  try {
    return ok({}, 200, { "set-cookie": accessCookie(await grantAccess(invite), request) });
  } catch {
    return fail("unavailable", 503);
  }
}

export async function DELETE(request: Request) {
  if (!sameSite(request)) return fail("forbidden", 403);
  const config = configOrFail();
  if (config instanceof Response) return config;
  await revokeAccess(request).catch(() => undefined);
  return ok({}, 200, { "set-cookie": accessCookie(null, request) });
}
