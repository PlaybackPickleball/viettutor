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
  textVi: "Anh nhớ em",
  tokens: ["Anh", "nhớ", "em"],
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
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await POST(request({ consent: true, lines: [line] }));
    expect(res.status).toBe(503);
    const data = (await res.json()) as { error?: string; translated?: unknown };
    expect(data.error).toBe("translate_unavailable");
    expect(data.translated).toBeUndefined();
  });
});
