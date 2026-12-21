import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestMyKaraokeTranslate } from "./autoTranslateClient";
import type { MyKaraokeLine } from "./types";

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  });
  vi.stubGlobal("window", {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function line(id: string, textVi: string): MyKaraokeLine {
  return { id, textVi, textEn: "", translationSource: "none", start: null, end: null };
}

describe("requestMyKaraokeTranslate", () => {
  it("keeps a finished batch when a later batch fails", async () => {
    const lines = [
      line("a", "Xin chào"),
      line("b", "Cảm ơn"),
      line("c", "Tạm biệt"),
      line("d", "Hẹn gặp"),
      line("e", "Anh nhớ em"),
    ];
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        calls += 1;
        const body = JSON.parse(String(init?.body || "{}")) as {
          consent?: boolean;
          lines?: { lineId: string; tokens: string[] }[];
        };
        expect(body.consent).toBe(true);
        expect(JSON.stringify(body)).not.toMatch(/audio/i);
        if (calls > 1) {
          return new Response(JSON.stringify({ ok: false, error: "translate_failed", message: "down" }), {
            status: 502,
          });
        }
        return new Response(
          JSON.stringify({
            ok: true,
            translated: (body.lines || []).map((row) => ({
              lineId: row.lineId,
              translationEn: "Hello.",
              glosses: row.tokens.map((_, i) => ({ start: i, end: i, textEn: "hi" })),
              wordGlosses: row.tokens.map(() => "hi"),
            })),
            unfinished: [],
          }),
          { status: 200 },
        );
      }),
    );

    const saved: MyKaraokeLine[][] = [];
    const result = await requestMyKaraokeTranslate({
      songId: "my-test",
      lines,
      consent: true,
      onBatch: (next) => saved.push(next),
    });
    expect(result.ok).toBe(false);
    expect(result.lines[0]!.textEn).toBe("Hello.");
    expect(result.lines[4]!.textEn).toBe("");
    expect(saved.length).toBeGreaterThan(0);
  });

  it("reuses a later chorus instead of requesting it again", async () => {
    const chorus = "Anh nhớ em mỗi ngày";
    const lines = [
      line("l0", "Mở đầu"),
      line("l1", chorus),
      line("l2", "Mở đầu"),
      line("l3", "Câu khác"),
      line("l4", "Câu khác hai"),
      line("l5", "Mở đầu"),
      line("l6", chorus),
      line("l7", "Mở đầu"),
    ];
    const requested: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || "{}")) as {
          lines?: { lineId: string; tokens: string[] }[];
        };
        for (const row of body.lines || []) requested.push(row.lineId);
        return new Response(
          JSON.stringify({
            ok: true,
            translated: (body.lines || []).map((row) => ({
              lineId: row.lineId,
              translationEn: "Translated.",
              glosses: row.tokens.map((_, i) => ({ start: i, end: i, textEn: "gloss" })),
              wordGlosses: row.tokens.map(() => "gloss"),
            })),
            unfinished: [],
          }),
          { status: 200 },
        );
      }),
    );
    const result = await requestMyKaraokeTranslate({
      songId: "my-chorus",
      lines,
      consent: true,
    });
    expect(result.ok).toBe(true);
    expect(requested).toContain("l1");
    expect(requested).not.toContain("l6");
    expect(result.lines[6]!.textEn).toBe("Translated.");
  });

  it("does not call the API when every line is already translated", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const lines: MyKaraokeLine[] = [
      {
        id: "a",
        textVi: "Xin chào",
        textEn: "Hello",
        translationSource: "machine",
        start: null,
        end: null,
        wordGlosses: ["hello", "hi"],
        phraseGlosses: [
          { start: 0, end: 0, textEn: "hello" },
          { start: 1, end: 1, textEn: "hi" },
        ],
      },
    ];
    const result = await requestMyKaraokeTranslate({
      songId: "my-cached",
      lines,
      consent: true,
    });
    expect(result.ok).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
