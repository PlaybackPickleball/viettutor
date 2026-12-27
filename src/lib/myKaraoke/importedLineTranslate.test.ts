import { afterEach, describe, expect, it, vi } from "vitest";
import { lyricTokensFromText } from "./glossAlign";
import { translateImportedLines } from "./importedLineTranslate";

function googleFetch(translations: Record<string, string>) {
  return vi.fn(async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body || "{}")) as { q?: string };
    const translatedText = translations[body.q || ""];
    if (!translatedText) {
      return new Response("missing", { status: 500 });
    }
    return new Response(JSON.stringify({ data: { translations: [{ translatedText }] } }), {
      status: 200,
    });
  });
}

describe("translateImportedLines", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("translates each unique line once and keeps dictionary compounds", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-key");
    const fetchImpl = googleFetch({
      "Bây giờ mình về nha.": "I'm going home now.",
      mình: "I",
      nha: "dental",
    });
    const textVi = "Bây giờ mình về nha.";
    const tokens = lyricTokensFromText(textVi);
    const result = await translateImportedLines(
      [
        { lineId: "l1", textVi, tokens },
        { lineId: "l3", textVi, tokens },
      ],
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.translated).toHaveLength(2);
    expect(result.translated[0]?.translationEn).toBe("I'm going home now.");
    expect(result.translated[1]?.translationEn).toBe("I'm going home now.");
    expect(result.translated[0]?.phraseGlosses).toEqual(
      expect.arrayContaining([
        { start: 0, end: 1, textEn: "now" },
        { start: 3, end: 3, textEn: "to return / come home" },
        { start: 4, end: 4, textEn: "okay? (friendly ending)" },
      ]),
    );
    expect(JSON.stringify(result)).not.toContain("dental");
    const asked = fetchImpl.mock.calls.map((call) => (JSON.parse(String(call[1]?.body || "{}")) as { q?: string }).q);
    expect(asked).not.toContain("nha");
    const lineCalls = fetchImpl.mock.calls.filter((call) => {
      const body = JSON.parse(String(call[1]?.body || "{}")) as { q?: string };
      return body.q === textVi;
    });
    expect(lineCalls).toHaveLength(1);
    expect(JSON.stringify(result)).not.toContain("test-key");
  });

  it("leaves a gloss blank when the separate lookup fails", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-key");
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || "{}")) as { q?: string };
      if (body.q === "Xin chào bạn") {
        return new Response(
          JSON.stringify({ data: { translations: [{ translatedText: "Hello friend" }] } }),
          { status: 200 },
        );
      }
      return new Response("nope", { status: 500 });
    });
    const textVi = "Xin chào bạn";
    const result = await translateImportedLines(
      [{ lineId: "l1", textVi, tokens: lyricTokensFromText(textVi) }],
      fetchImpl as unknown as typeof fetch,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.translated[0]?.translationEn).toBe("Hello friend");
    const glossText = (result.translated[0]?.phraseGlosses || []).map((g) => g.textEn).join(" ");
    expect(glossText).not.toMatch(/Hello friend/);
  });
});
