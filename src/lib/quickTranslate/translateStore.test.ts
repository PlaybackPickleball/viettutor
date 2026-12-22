import { describe, expect, it } from "vitest";
import {
  readTranslationCache,
  releaseGoogleChars,
  reserveDailyChars,
  reserveGoogleChars,
  writeTranslationCache,
} from "./translateStore";
import { billingDayUtc } from "./limits";

describe("quick translator cache and limits", () => {
  it("keeps personal cache entries on separate viewers", async () => {
    const text = `câu riêng ${Date.now()}`;
    await writeTranslationCache({
      scope: { kind: "viewer", viewerKey: "viewer-a" },
      text,
      source: "vi",
      target: "en",
      translation: "private sentence",
    });
    const mine = await readTranslationCache({
      scope: { kind: "viewer", viewerKey: "viewer-a" },
      text,
      source: "vi",
      target: "en",
    });
    const other = await readTranslationCache({
      scope: { kind: "viewer", viewerKey: "viewer-b" },
      text,
      source: "vi",
      target: "en",
    });
    expect(mine).toBe("private sentence");
    expect(other).toBeNull();
  });

  it("reserves characters atomically and can release a failed call", async () => {
    const viewer = `limit-${Date.now()}`;
    const first = await reserveGoogleChars(viewer, 10);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    await releaseGoogleChars(viewer, first);
    const again = await reserveGoogleChars(viewer, 10);
    expect(again.ok).toBe(true);
    expect(billingDayUtc()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("stops a viewer who would exceed the daily character limit", async () => {
    const viewer = `daily-${Date.now()}`;
    const tooMuch = await reserveGoogleChars(viewer, 1001);
    expect(tooMuch.ok).toBe(false);
    if (!tooMuch.ok) expect(tooMuch.reason).toBe("daily");
  });

  it("keeps a separate daily budget for the network address", async () => {
    const ip = `ip:daily-${Date.now()}`;
    const first = await reserveDailyChars(ip, 1000);
    expect(first.ok).toBe(true);
    const second = await reserveDailyChars(ip, 1);
    expect(second.ok).toBe(false);
  });
});
