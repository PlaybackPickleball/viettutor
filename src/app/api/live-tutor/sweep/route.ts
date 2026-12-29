import { sameSecret } from "@/lib/liveTutor/access";
import { configOrFail, fail, ok } from "@/lib/liveTutor/http";
import { markSwept, sweepOverdue } from "@/lib/liveTutor/watchdog";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Called every minute by an outside scheduler. Ends any call past its deadline. */
export async function POST(request: Request) {
  const config = configOrFail();
  if (config instanceof Response) return config;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!config.watchdogSecret || !given || !sameSecret(given, config.watchdogSecret)) return fail("unauthorized", 401);
  try {
    const ended = await sweepOverdue(config);
    await markSwept();
    return ok({ ended });
  } catch {
    return fail("unavailable", 503);
  }
}
