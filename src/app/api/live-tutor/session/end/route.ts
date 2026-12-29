import { authorize, fail, ok, readJson } from "@/lib/liveTutor/http";
import { getSession, markEnding } from "@/lib/liveTutor/ledger";
import { endCall, wakeWatchdog } from "@/lib/liveTutor/watchdog";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Ends this learner's call. The provider call id is looked up here and never leaves the server. */
export async function POST(request: Request) {
  try {
    const auth = await authorize(request);
    if (auth instanceof Response) return auth;
    const body = await readJson(request, 500);
    const id = typeof body?.sessionId === "string" ? body.sessionId : "";
    const session = id ? await getSession(id) : null;
    if (!session || session.learnerId !== auth.learnerId) return fail("invalid", 404);

    let done = session;
    if (session.status !== "ended") {
      await markEnding(id, "learner_ended");
      wakeWatchdog(id);
      // Give the watchdog time to settle with its measured usage.
      for (let i = 0; i < 25; i += 1) {
        await new Promise((r) => setTimeout(r, 400));
        done = (await getSession(id)) ?? done;
        if (done.status === "ended") break;
      }
      if (done.status !== "ended") done = (await endCall(auth.config, done, "learner_ended")) ?? done;
    }
    if (done.status !== "ended") return fail("unavailable", 503);
    return ok({ usedSeconds: done.usedSeconds ?? 0 });
  } catch {
    return fail("unavailable", 503);
  }
}
