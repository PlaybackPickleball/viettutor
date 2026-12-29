import { after } from "next/server";
import { safetyId } from "@/lib/liveTutor/access";
import { parseSetup } from "@/lib/liveTutor/catalog";
import { authorize, fail, ok, readJson } from "@/lib/liveTutor/http";
import { sessionContext } from "@/lib/liveTutor/instructions";
import { parseRevisit } from "@/lib/liveTutor/memory";
import { abandonSession, activateSession, reserveSession } from "@/lib/liveTutor/ledger";
import { createCall, hangUp, sessionPayload } from "@/lib/liveTutor/provider";
import { guardCall, sweepOverdue, watchdogReady } from "@/lib/liveTutor/watchdog";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";
/** Covers setup plus the longest call, which the watchdog below oversees. */
export const maxDuration = 300;

/** Unified WebRTC setup. The browser sends its offer and gets back only the answer. */
export async function POST(request: Request) {
  try {
    const auth = await authorize(request);
    if (auth instanceof Response) return auth;
    const { config, learnerId } = auth;

    const limited = await takeRateLimitToken(`lt-start:${learnerId}`, { limit: 6, windowMs: 60_000 });
    if (!limited.ok) return fail("rate_limited", 429);

    const body = await readJson(request, 40_000);
    const setup = parseSetup(body?.setup);
    const sdp = typeof body?.sdp === "string" ? body.sdp : "";
    if (!setup || body?.consent !== true || !sdp.startsWith("v=0") || !sdp.includes("m=audio") || sdp.includes("m=video")) {
      return fail("invalid", 400);
    }
    const context = sessionContext(setup, parseRevisit(body?.revisit));
    if (!context) return fail("invalid", 400);

    if (!(await watchdogReady(config))) return fail("unavailable", 503);
    await sweepOverdue(config);

    const reserved = await reserveSession(config, learnerId, setup.scenario);
    if (!reserved.ok) return fail(reserved.reason, reserved.reason === "active_session" ? 409 : 429);
    const id = reserved.session.id;

    const call = await createCall(config, sdp, sessionPayload(config, setup, context), safetyId(learnerId));
    if (!call.ok) {
      console.error(`live-tutor: provider create failed (${call.status})`);
      await abandonSession(id, "provider_rejected", call.uncertain);
      return fail(call.uncertain ? "provider_unavailable" : "provider_rejected", 502);
    }

    const session = await activateSession(id, call.callId).catch(() => null);
    if (!session) {
      await hangUp(config, call.callId);
      return fail("unavailable", 503);
    }

    after(async () => {
      try {
        await guardCall(config, session);
      } catch {
        console.error("live-tutor: watchdog error");
        await hangUp(config, call.callId);
      }
    });

    const seconds = Math.max(0, Math.floor((session.deadlineMs - Date.now()) / 1000));
    return ok({ session: { sessionId: id, sdp: call.sdp, seconds } });
  } catch {
    console.error("live-tutor: session start failed");
    return fail("unavailable", 503);
  }
}
