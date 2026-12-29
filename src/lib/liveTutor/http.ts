import { NextResponse } from "next/server";
import { activeConfig, learnerFor } from "./access";
import type { LiveTutorConfig } from "./config";
import type { TutorErrorCode } from "./protocol";

export const NO_STORE = { "cache-control": "private, no-store" };

export function ok(body: object, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json({ ok: true, ...body }, { status, headers: { ...NO_STORE, ...headers } });
}

export function fail(code: TutorErrorCode, status: number) {
  return NextResponse.json({ ok: false, code }, { status, headers: NO_STORE });
}

/** The host rewrites Host, so cross-site writes are refused by Sec-Fetch-Site. */
export function sameSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  return Boolean(origin && origin !== "null");
}

export async function readJson(request: Request, maxBytes: number): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.includes("application/json")) return null;
  const text = await request.text().catch(() => "");
  if (!text || text.length > maxBytes) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function configOrFail(): LiveTutorConfig | Response {
  const result = activeConfig();
  if (result.ok) return result.config;
  if (result.reason === "misconfigured") console.error(`live-tutor: ${result.detail}`);
  return fail(result.reason === "missing_key" ? "missing_key" : "disabled", 503);
}

export async function authorize(
  request: Request,
): Promise<{ config: LiveTutorConfig; learnerId: string } | Response> {
  if (request.method !== "GET" && !sameSite(request)) return fail("forbidden", 403);
  const config = configOrFail();
  if (config instanceof Response) return config;
  const learnerId = await learnerFor(request, config);
  if (!learnerId) return fail("unauthorized", 401);
  return { config, learnerId };
}
