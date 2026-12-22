import { describe, expect, it } from "vitest";
import {
  decodeTranslateEntities,
  normalizeTranslateText,
  parseTranslateLang,
} from "./translateText";
import { readTranslationCache, writeTranslationCache } from "./translateStore";
import {
  billingPeriodUtc,
  estimateTranslateCostUsd,
  translationMaxInputLength,
} from "./limits";

describe("quick translator text", () => {
  it("preserves Vietnamese accents and punctuation", () => {
    expect(normalizeTranslateText("  Em có khỏe không?  ")).toBe("Em có khỏe không?");
    expect(normalizeTranslateText("má")).not.toBe(normalizeTranslateText("ma"));
  });

  it("does not treat an unaccented cache entry as the accented phrase", async () => {
    const stamp = Date.now();
    await writeTranslationCache({
      scope: { kind: "viewer", viewerKey: `accent-${stamp}` },
      text: "má",
      source: "vi",
      target: "en",
      translation: "mother",
    });
    const plain = await readTranslationCache({
      scope: { kind: "viewer", viewerKey: `accent-${stamp}` },
      text: "ma",
      source: "vi",
      target: "en",
    });
    const accented = await readTranslationCache({
      scope: { kind: "viewer", viewerKey: `accent-${stamp}` },
      text: "má",
      source: "vi",
      target: "en",
    });
    expect(plain).toBeNull();
    expect(accented).toBe("mother");
  });

  it("accepts only vi and en", () => {
    expect(parseTranslateLang("VI")).toBe("vi");
    expect(parseTranslateLang("fr")).toBeNull();
  });

  it("decodes entities without treating the string as HTML", () => {
    expect(decodeTranslateEntities("I don&#39;t understand.")).toBe("I don't understand.");
  });

  it("caps the MVP input length at 500", () => {
    expect(translationMaxInputLength()).toBeLessThanOrEqual(500);
  });

  it("estimates cost only above the free allowance", () => {
    expect(estimateTranslateCostUsd(1000)).toBe(0);
    expect(estimateTranslateCostUsd(1_500_000)).toBe(20);
  });

  it("uses a UTC billing month", () => {
    expect(billingPeriodUtc(new Date("2026-12-22T02:00:00Z"))).toBe("2026-12");
  });
});
