import { afterEach, describe, expect, it } from "vitest";
import { requireSingPlaybackRead, requireSingViewer } from "./adminAuth";

const ORIGINAL_APP_ID = process.env.CURSOR_APP_ID;

afterEach(() => {
  if (ORIGINAL_APP_ID === undefined) delete process.env.CURSOR_APP_ID;
  else process.env.CURSOR_APP_ID = ORIGINAL_APP_ID;
});

describe("sing admin userId allowlist", () => {
  it("parses comma-separated Cursor user ids", () => {
    const raw = "54786101, 99 ";
    const set = new Set(
      raw
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0),
    );
    expect(set.has(54786101)).toBe(true);
    expect(set.has(99)).toBe(true);
    expect(set.has(1)).toBe(false);
  });
});

describe("public karaoke playback reads", () => {
  it("allows missing identity headers so public visitors can load premade songs", async () => {
    process.env.CURSOR_APP_ID = "app_public_karaoke_test";
    const request = new Request("https://ami-lingua.example/api/sing/karaoke/ngay-mai-nguoi-ta-lay-chong", {
      headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    });
    const viewer = await requireSingPlaybackRead(request);
    expect(viewer).toEqual({ viewerKey: "ip:203.0.113.9" });
  });

  it("still requires a signed-in viewer for private karaoke file reads", async () => {
    process.env.CURSOR_APP_ID = "app_public_karaoke_test";
    const request = new Request("https://ami-lingua.example/api/sing/media/ngay-mai-nguoi-ta-lay-chong");
    const result = await requireSingViewer(request);
    expect(result).toBeInstanceOf(Response);
    if (result instanceof Response) {
      expect(result.status).toBe(401);
    }
  });
});
