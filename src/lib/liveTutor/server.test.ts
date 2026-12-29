import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const background: (() => Promise<void>)[] = [];
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (work: () => Promise<void>) => background.push(work),
}));

import { POST as invite } from "@/app/api/live-tutor/access/route";
import { POST as endSession } from "@/app/api/live-tutor/session/end/route";
import { POST as startSession } from "@/app/api/live-tutor/session/route";
import { GET as status } from "@/app/api/live-tutor/status/route";
import { POST as sweep } from "@/app/api/live-tutor/sweep/route";
import { sql } from "@/lib/db";
import { ACCESS_COOKIE, grantAccess } from "./access";
import type { SessionSetup } from "./catalog";
import { loadLiveTutorConfig, parseInvites, type LiveTutorConfig } from "./config";
import { sessionContext } from "./instructions";
import { activateSession, allowance, getSession, reserveSession, settleSession } from "./ledger";
import { addResponseUsage, emptyUsage, SIDE_INPUT_ESTIMATE, usageMicros, withSideInput } from "./pricing";
import { sessionPayload } from "./provider";
import { guardCall, sweepOverdue, violation, watchCall, type Sideband } from "./watchdog";

const CODE = "pilot-code-abcdef";
const SETUP: SessionSetup = { tutor: "female", level: "heritage", correction: "gentle", scenario: "home", mode: "hands_free", role: "mother" };
const SDP = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";

let provider: string[] = [];
let providerStatus = 201;
let learner = "";
let n = 0;

function config(): LiveTutorConfig {
  const result = loadLiveTutorConfig();
  if (!result.ok) throw new Error(result.detail);
  return result.config;
}

async function cookieFor(id = learner) {
  const token = await grantAccess(config().invites.find((i) => i.learnerId === id)!);
  return `${ACCESS_COOKIE}=${token}`;
}

function post(path: string, body: unknown, cookie?: string) {
  return new Request(`https://app.test/api/live-tutor/${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      "x-forwarded-for": `203.0.113.${n}`,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

const startBody = { setup: SETUP, sdp: SDP, consent: true };

function fakeSideband() {
  let handler: (e: Record<string, unknown>) => void = () => undefined;
  const side: Sideband = {
    onEvent: (h) => void (handler = h),
    onClose: () => undefined,
    close: () => undefined,
  };
  return { side, emit: (e: Record<string, unknown>) => handler(e) };
}

async function activeCall(seconds?: number) {
  const c = seconds ? { ...config(), maxSessionSeconds: seconds } : config();
  const r = await reserveSession(c, learner, "home");
  if (!r.ok) throw new Error(r.reason);
  return (await activateSession(r.session.id, "rtc_test"))!;
}

beforeEach(async () => {
  n += 1;
  learner = `learner${n}`;
  vi.stubEnv("LIVE_TUTOR_ENABLED", "1");
  vi.stubEnv("LIVE_TUTOR_WATCHDOG", "in-process");
  vi.stubEnv("LIVE_TUTOR_PILOT_INVITES", `${learner}:${CODE},other:other-code-abcdef`);
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  provider = [];
  providerStatus = 201;
  background.length = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    provider.push(String(url).replace("https://api.openai.com/v1", ""));
    if (String(url).endsWith("/hangup")) return new Response(null, { status: 200 });
    if (providerStatus !== 201) return new Response("no", { status: providerStatus });
    return new Response("v=0\r\nanswer", { status: 201, headers: { location: "/v1/realtime/calls/rtc_test" } });
  });
  await sql("delete from live_tutor_sessions");
  await sql("delete from live_tutor_access");
  await sql("delete from live_tutor_watchdog");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("configuration", () => {
  it("is off unless enabled, and needs pilot users and a watchdog choice", () => {
    vi.stubEnv("LIVE_TUTOR_ENABLED", "");
    expect(loadLiveTutorConfig()).toMatchObject({ ok: false, reason: "disabled" });
    vi.stubEnv("LIVE_TUTOR_ENABLED", "1");
    vi.stubEnv("LIVE_TUTOR_PILOT_INVITES", "");
    expect(loadLiveTutorConfig()).toMatchObject({ ok: false, reason: "disabled" });
    vi.stubEnv("LIVE_TUTOR_PILOT_INVITES", `a:${CODE}`);
    vi.stubEnv("LIVE_TUTOR_WATCHDOG", "");
    expect(loadLiveTutorConfig()).toMatchObject({ ok: false, reason: "misconfigured" });
  });

  it("defaults to the mini model and three minutes, and refuses unknown models", () => {
    expect(config()).toMatchObject({ model: "gpt-realtime-2.1-mini", dailySeconds: 180 });
    vi.stubEnv("LIVE_TUTOR_MODEL", "gpt-unknown");
    expect(loadLiveTutorConfig()).toMatchObject({ ok: false, reason: "misconfigured" });
  });

  it("reports a missing key and refuses short invite codes", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await status(new Request("https://app.test/api/live-tutor/status"));
    expect((await res.json()).status).toEqual({ available: false, reason: "missing_key" });
    expect(() => parseInvites("a:short")).toThrow();
  });

  it("configures patient turn taking that the learner can interrupt", () => {
    const payload = sessionPayload(config(), SETUP, sessionContext(SETUP)!);
    expect(payload.audio.input.turn_detection).toMatchObject({
      type: "semantic_vad",
      eagerness: "low",
      interrupt_response: true,
      create_response: true,
    });
    expect(payload.max_output_tokens).toBe(420);
    expect(payload.model).toBe("gpt-realtime-2.1-mini");
    expect(payload.tracing).toBeNull();
    const ptt = { ...SETUP, mode: "push_to_talk" as const, tutor: "male" as const };
    const manual = sessionPayload(config(), ptt, sessionContext(ptt)!);
    expect(manual.audio.input.turn_detection).toBeNull();
    expect(manual.audio.output.voice).toBe("cedar");
  });
});

describe("access", () => {
  it("never reaches the provider without a pilot grant", async () => {
    expect((await startSession(post("session", startBody))).status).toBe(401);
    expect((await startSession(post("session", startBody, `${ACCESS_COOKIE}=${"a".repeat(64)}`))).status).toBe(401);
    expect(provider).toEqual([]);
  });

  it("exchanges an invite code for a cookie, and rotating the code revokes it", async () => {
    expect((await invite(post("access", { code: "wrong-code-000000" }))).status).toBe(401);
    const res = await invite(post("access", { code: CODE }));
    const set = res.headers.get("set-cookie")!;
    expect(set).toContain("HttpOnly");
    expect(set).toContain("Secure");
    expect(set).not.toContain(CODE);
    const cookie = set.split(";")[0]!;
    vi.stubEnv("LIVE_TUTOR_PILOT_INVITES", `${learner}:rotated-code-abcdef`);
    expect((await startSession(post("session", startBody, cookie))).status).toBe(401);
  });

  it("refuses cross-site requests", async () => {
    const req = new Request("https://app.test/api/live-tutor/session", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site", cookie: await cookieFor() },
      body: JSON.stringify(startBody),
    });
    expect((await startSession(req)).status).toBe(403);
  });
});

describe("sessions", () => {
  it("keeps the call id and key on the server and allows one session per learner", async () => {
    const cookie = await cookieFor();
    const [a, b] = await Promise.all([
      startSession(post("session", startBody, cookie)),
      startSession(post("session", startBody, cookie)),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const text = await (a.status === 200 ? a : b).text();
    expect(text).not.toContain("rtc_test");
    expect(text).not.toContain("test-key");
    expect(provider).toEqual(["/realtime/calls"]);
    expect(background).toHaveLength(1);
    const { session } = JSON.parse(text);
    expect((await getSession(session.sessionId))?.callId).toBe("rtc_test");
  });

  it("requires consent", async () => {
    const res = await startSession(post("session", { ...startBody, consent: false }, await cookieFor()));
    expect(res.status).toBe(400);
    expect(provider).toEqual([]);
  });

  it("refunds a rejected provider request", async () => {
    providerStatus = 400;
    const res = await startSession(post("session", startBody, await cookieFor()));
    expect(await res.json()).toEqual({ ok: false, code: "provider_rejected" });
    expect(await allowance(config(), learner)).toMatchObject({ remainingSeconds: 180, blocked: null });
    const [row] = await sql<{ billed_micros: unknown }>("select billed_micros from live_tutor_sessions");
    expect(Number(row!.billed_micros)).toBe(0);
  });

  it("does not let another learner end a session", async () => {
    const call = await activeCall();
    const res = await endSession(post("session/end", { sessionId: call.id }, await cookieFor("other")));
    expect(res.status).toBe(404);
  });
});

describe("limits", () => {
  it("enforces the learner's daily minutes", async () => {
    const noon = Date.UTC(2026, 11, 29, 12);
    const r = await reserveSession(config(), learner, "home", noon);
    if (!r.ok) throw new Error(r.reason);
    await activateSession(r.session.id, "rtc_test", noon);
    await settleSession(config(), r.session.id, "deadline", null, noon + 180_000);
    expect(await reserveSession(config(), learner, "home", noon + 181_000)).toEqual({
      ok: false,
      reason: "learner_quota",
    });
  });

  it("enforces the global daily and monthly budgets", async () => {
    const tiny = { ...config(), dailyBudgetMicros: 1_000 };
    expect(await reserveSession(tiny, learner, "home")).toEqual({ ok: false, reason: "budget" });
    const monthly = { ...config(), monthlyBudgetMicros: 1_000 };
    expect(await reserveSession(monthly, learner, "home")).toEqual({ ok: false, reason: "budget" });
  });

  it("caps simultaneous calls across learners", async () => {
    const one = { ...config(), maxConcurrent: 1 };
    expect((await reserveSession(one, learner, "home")).ok).toBe(true);
    expect(await reserveSession(one, "other", "home")).toEqual({ ok: false, reason: "busy" });
  });

  it("prices provider usage and settles to the measured cost", async () => {
    const usage = addResponseUsage(emptyUsage(), {
      input_tokens: 1000,
      input_token_details: { audio_tokens: 1000 },
      output_tokens: 1000,
      output_token_details: { audio_tokens: 1000 },
    });
    expect(usageMicros(usage, "gpt-realtime-2.1-mini", null)).toBe(30_000);
    const a = await activeCall();
    expect((await settleSession(config(), a.id, "x", { usage, complete: true }))?.billedMicros).toBe(30_000);
    const r = await reserveSession(config(), "other", "home");
    if (!r.ok) throw new Error();
    const b = (await activateSession(r.session.id, "rtc_b"))!;
    expect((await settleSession(config(), b.id, "x", { usage, complete: false }))?.billedMicros).toBe(b.reservedMicros);
  });
});

describe("watchdog", () => {
  it("hangs up at the deadline without the browser", async () => {
    const call = await activeCall();
    const { side, emit } = fakeSideband();
    const run = watchCall(config(), { ...call, deadlineMs: Date.now() + 150 }, side, { tickMs: 30 });
    emit({ type: "response.created", response: { id: "r1", conversation_id: "c", max_output_tokens: 1200 } });
    emit({
      type: "response.done",
      response: { id: "r1", usage: { output_tokens: 100, output_token_details: { audio_tokens: 100 } } },
    });
    expect(await run).toBe("deadline");
    expect(provider).toEqual(["/realtime/calls/rtc_test/hangup"]);
    expect(await getSession(call.id)).toMatchObject({ status: "ended", billedMicros: 2_000, usageComplete: true });
  });

  it("ends promptly when the learner hangs up", async () => {
    const call = await activeCall();
    const { side } = fakeSideband();
    const run = watchCall(config(), call, side, { tickMs: 60_000 });
    const res = await endSession(post("session/end", { sessionId: call.id }, await cookieFor()));
    expect(res.status).toBe(200);
    expect(await run).toBe("learner_ended");
    expect(await getSession(call.id)).toMatchObject({ status: "ended", usageComplete: true, billedMicros: 0 });
  });

  it("counts input the provider leaves out of side responses", () => {
    const usage = withSideInput(addResponseUsage(emptyUsage(), { input_tokens: 0 }), "recap", { input_tokens: 0 });
    expect(usage.inputText).toBe(SIDE_INPUT_ESTIMATE.recap);
    expect(withSideInput(emptyUsage(), "unknown", { input_tokens: 0 }).inputText).toBe(0);
  });

  it("ends a call that spends its reservation", async () => {
    const call = await activeCall();
    const { side, emit } = fakeSideband();
    const run = watchCall(config(), call, side, { tickMs: 30 });
    emit({ type: "response.created", response: { id: "r1", conversation_id: "c" } });
    emit({
      type: "response.done",
      response: { id: "r1", usage: { output_tokens: 100_000, output_token_details: { audio_tokens: 100_000 } } },
    });
    expect(await run).toBe("usage_limit");
  });

  it("ends a call it cannot watch", async () => {
    const call = await activeCall();
    const failing = async () => {
      throw new Error("no");
    };
    expect(await guardCall(config(), call, failing, { retryMs: 1 })).toBe("sideband_failed");
    expect(provider).toEqual(["/realtime/calls/rtc_test/hangup"]);
  });

  it("treats session changes from the browser as tampering", () => {
    expect(violation({ type: "session.updated" })).toBe("session_changed");
    expect(violation({ type: "response.created", response: { max_output_tokens: "inf" } })).toBe("session_changed");
    expect(
      violation({ type: "response.created", response: { conversation_id: null, metadata: { topic: "recap" } } }),
    ).toBeNull();
  });

  it("sweeps overdue calls and gates starts on the external scheduler", async () => {
    const call = await activeCall();
    expect(await sweepOverdue(config(), call.deadlineMs + 10_000)).toBe(1);
    expect(provider).toEqual(["/realtime/calls/rtc_test/hangup"]);

    vi.stubEnv("LIVE_TUTOR_WATCHDOG", "external");
    vi.stubEnv("LIVE_TUTOR_WATCHDOG_SECRET", "s".repeat(30));
    const cookie = await cookieFor("other");
    expect((await startSession(post("session", startBody, cookie))).status).toBe(503);
    const sweepWith = (token: string) =>
      sweep(new Request("https://app.test/api/live-tutor/sweep", { method: "POST", headers: { authorization: `Bearer ${token}` } }));
    expect((await sweepWith("nope")).status).toBe(401);
    expect((await sweepWith("s".repeat(30))).status).toBe(200);
    expect((await startSession(post("session", startBody, cookie))).status).toBe(200);
  });
});
