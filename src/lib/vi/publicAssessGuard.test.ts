import { describe, expect, it } from "vitest";
import {
  MAX_VI_AUDIO_BASE64_CHARS,
  MAX_VI_AUDIO_BYTES,
  VI_ASSESS_DAILY_APP_CAP,
  VI_ASSESS_PER_HOUR,
  VI_ASSESS_PER_MIN,
  visitorKeyFromRequest,
} from "./publicAssessGuard";

describe("publicAssessGuard", () => {
  it("keeps short-take size caps tight", () => {
    expect(MAX_VI_AUDIO_BYTES).toBeLessThanOrEqual(300_000);
    expect(MAX_VI_AUDIO_BASE64_CHARS).toBeLessThanOrEqual(500_000);
  });

  it("defines spend guards", () => {
    expect(VI_ASSESS_PER_MIN).toBeGreaterThan(0);
    expect(VI_ASSESS_PER_HOUR).toBeGreaterThan(VI_ASSESS_PER_MIN);
    expect(VI_ASSESS_DAILY_APP_CAP).toBeGreaterThan(100);
  });

  it("hashes anonymous visitors opaquely", () => {
    const req = new Request("https://example.test/api/vi/assess", {
      headers: { "x-forwarded-for": "203.0.113.10" },
    });
    const a = visitorKeyFromRequest(req, null);
    const b = visitorKeyFromRequest(req, null);
    expect(a).toBe(b);
    expect(a.startsWith("anon:")).toBe(true);
    expect(a.includes("203.0.113.10")).toBe(false);
  });
});
