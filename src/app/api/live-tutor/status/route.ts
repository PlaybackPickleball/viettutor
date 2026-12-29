import { activeConfig, learnerFor } from "@/lib/liveTutor/access";
import { ok } from "@/lib/liveTutor/http";
import { allowance } from "@/lib/liveTutor/ledger";
import type { TutorStatus } from "@/lib/liveTutor/protocol";
import { sweepOverdue } from "@/lib/liveTutor/watchdog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (status: TutorStatus) => ok({ status });

export async function GET(request: Request) {
  const result = activeConfig();
  if (!result.ok) {
    if (result.reason === "misconfigured") console.error(`live-tutor: ${result.detail}`);
    return reply({ available: false, reason: result.reason === "missing_key" ? "missing_key" : "disabled" });
  }
  const { config } = result;
  try {
    const learnerId = await learnerFor(request, config);
    if (!learnerId) return reply({ available: true, authorized: false, dailySeconds: config.dailySeconds });
    await sweepOverdue(config).catch(() => 0);
    return reply({ available: true, authorized: true, allowance: await allowance(config, learnerId) });
  } catch {
    return reply({ available: false, reason: "unavailable" });
  }
}
