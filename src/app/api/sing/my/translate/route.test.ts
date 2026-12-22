import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

function request(body: unknown, headers?: Record<string, string>) {
  return new Request("http://localhost/api/sing/my/translate", {
    method: "POST",
    headers: { "content-type": "application/json", ...(headers || {}) },
    body: JSON.stringify(body),
  });
}

const line = {
  lineId: "l1",
  textVi: "Bây giờ mình về nha.",
  tokens: ["Bây", "giờ", "mình", "về", "nha."],
};

describe("POST /api/sing/my/translate", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("requires consent before any translation", async () => {
    const res = await POST(request({ lines: [line] }));
    expect(res.status).toBe(403);
    const data = (await res.json()) as { error?: string; message?: string };
    expect(data.error).toBe("consent_required");
    expect(data.message).toMatch(/music stays on your device/i);
  });

  it("rejects audio payloads", async () => {
    const res = await POST(request({ consent: true, audio: "AAAA", lines: [line] }));
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error?: string };
    expect(data.error).toBe("audio_rejected");
  });

  it("reports missing credentials without inventing translations", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "unused-openai");
    const res = await POST(request({ consent: true, lines: [line] }));
    expect(res.status).toBe(503);
    const data = (await res.json()) as { error?: string; translated?: unknown };
    expect(data.error).toBe("translate_unavailable");
    expect(data.translated).toBeUndefined();
  });

  it("refuses a lyric batch that would pass the daily translation budget", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-key");
    vi.stubEnv("CURSOR_APP_ID", "app_public_karaoke_translate_test");
    const cookie = "b".repeat(32);
    const { reserveKaraokeTranslateChars, MY_KARAOKE_TRANSLATE_VIEWER_CHARS_PER_DAY } = await import(
      "@/lib/myKaraoke/translateBudget"
    );
    const reserved = await reserveKaraokeTranslateChars({
      viewerKey: `d:${cookie}`,
      chars: MY_KARAOKE_TRANSLATE_VIEWER_CHARS_PER_DAY,
      unbound: false,
    });
    expect(reserved.ok).toBe(true);
    const res = await POST(
      request(
        { consent: true, lines: [line] },
        { cookie: `ami_mk_viewer=${cookie}`, "x-forwarded-for": "203.0.113.77" },
      ),
    );
    expect(res.status).toBe(429);
    const data = (await res.json()) as { error?: string };
    expect(data.error).toBe("usage_limit");
    if (reserved.ok) {
      const { releaseKaraokeTranslateChars } = await import("@/lib/myKaraoke/translateBudget");
      await releaseKaraokeTranslateChars(reserved.reservation);
    }
  });

  it("translates imported lines with Google and does not call OpenAI", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-key");
    vi.stubEnv("OPENAI_API_KEY", "unused-openai");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(String(url)).toContain("translation.googleapis.com");
      expect(String(url)).not.toContain("openai.com");
      const body = JSON.parse(String(init?.body || "{}")) as { q?: string };
      const translatedText =
        body.q === line.textVi ? "I'm going home now." : body.q === "mình" ? "I" : "okay";
      return new Response(JSON.stringify({ data: { translations: [{ translatedText }] } }), {
        status: 200,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      request({
        consent: true,
        lines: [
          line,
          { lineId: "l2", textVi: line.textVi, tokens: line.tokens },
        ],
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      ok?: boolean;
      provider?: string;
      translated?: Array<{ lineId: string; translationEn: string; phraseGlosses: { textEn: string }[] }>;
    };
    expect(data.ok).toBe(true);
    expect(data.provider).toBe("google");
    expect(data.translated).toHaveLength(2);
    expect(data.translated?.[0]?.translationEn).toBe("I'm going home now.");
    expect(data.translated?.[0]?.phraseGlosses.some((g) => g.textEn === "now")).toBe(true);
    const lineCalls = fetchMock.mock.calls.filter((call) => {
      const body = JSON.parse(String(call[1]?.body || "{}")) as { q?: string };
      return body.q === line.textVi;
    });
    expect(lineCalls).toHaveLength(1);
  });
});
