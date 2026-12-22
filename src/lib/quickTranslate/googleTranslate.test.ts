import { afterEach, describe, expect, it, vi } from "vitest";
import { translateWithGoogle } from "./googleTranslate";

describe("google translate client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("does not call Google when the key is missing", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "");
    const fetchImpl = vi.fn();
    const result = await translateWithGoogle({
      text: "Xin chào.",
      source: "vi",
      target: "en",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("missing_key");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends format text and the neural model, and returns the translation", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-key");
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("X-goog-api-key")).toBe("test-key");
      expect(String(init?.body)).toContain('"format":"text"');
      expect(String(init?.body)).toContain('"model":"nmt"');
      expect(String(_url)).not.toContain("test-key");
      return new Response(
        JSON.stringify({ data: { translations: [{ translatedText: "Hello." }] } }),
        { status: 200 },
      );
    });
    const result = await translateWithGoogle({
      text: "Xin chào.",
      source: "vi",
      target: "en",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result).toEqual({ ok: true, translation: "Hello." });
  });

  it("maps provider failures without exposing the key", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-key");
    const fetchImpl = vi.fn(async () => new Response("nope", { status: 403 }));
    const result = await translateWithGoogle({
      text: "Xin chào.",
      source: "vi",
      target: "en",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("invalid_key");
      expect(JSON.stringify(result)).not.toContain("test-key");
    }
  });
});
