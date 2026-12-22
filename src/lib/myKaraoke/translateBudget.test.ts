import { afterEach, describe, expect, it } from "vitest";
import {
  importedTranslateBillableChars,
  MY_KARAOKE_TRANSLATE_VIEWER_CHARS_PER_DAY,
  releaseKaraokeTranslateChars,
  reserveKaraokeTranslateChars,
} from "./translateBudget";
import { resolveMyKaraokeViewer } from "./viewer";

describe("karaoke translate budget", () => {
  it("counts each unique lyric line and its tokens", () => {
    const line = {
      lineId: "l1",
      textVi: "Bây giờ mình về nha.",
      tokens: ["Bây", "giờ", "mình", "về", "nha."],
    };
    const once = importedTranslateBillableChars([line]);
    const twice = importedTranslateBillableChars([line, { ...line, lineId: "l2" }]);
    expect(once).toBeGreaterThan(line.textVi.length);
    expect(twice).toBe(once + line.tokens.join("").length);
  });

  it("stops a viewer who would pass the daily character budget", async () => {
    const viewerKey = `d:limit-${Date.now()}`;
    const first = await reserveKaraokeTranslateChars({
      viewerKey,
      chars: MY_KARAOKE_TRANSLATE_VIEWER_CHARS_PER_DAY,
      unbound: false,
    });
    expect(first.ok).toBe(true);
    const second = await reserveKaraokeTranslateChars({
      viewerKey,
      chars: 1,
      unbound: false,
    });
    expect(second.ok).toBe(false);
    if (first.ok) await releaseKaraokeTranslateChars(first.reservation);
  });
});

describe("karaoke viewer cookie", () => {
  const originalAppId = process.env.CURSOR_APP_ID;

  afterEach(() => {
    if (originalAppId === undefined) delete process.env.CURSOR_APP_ID;
    else process.env.CURSOR_APP_ID = originalAppId;
  });

  it("ignores forwarding headers and keeps a stored cookie", async () => {
    process.env.CURSOR_APP_ID = "app_public_karaoke_budget_test";
    const cookie = "a".repeat(32);
    const request = new Request("https://ami-lingua.example/api/sing/my/translate", {
      headers: {
        cookie: `ami_mk_viewer=${cookie}`,
        "x-forwarded-for": "203.0.113.9",
        "x-real-ip": "198.51.100.4",
      },
    });
    const viewer = await resolveMyKaraokeViewer(request);
    expect(viewer.viewerKey).toBe(`d:${cookie}`);
    expect(viewer.unbound).toBe(false);
  });
});
