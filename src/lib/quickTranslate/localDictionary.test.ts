import { describe, expect, it } from "vitest";
import {
  localLexiconSize,
  lookupLocal,
  resetQuickTranslateLexiconForTests,
} from "./localDictionary";

describe("quickTranslate local dictionary", () => {
  resetQuickTranslateLexiconForTests();

  it("indexes approved lesson content", () => {
    expect(localLexiconSize()).toBeGreaterThan(50);
  });

  it("looks up quà as gift with an example", () => {
    const hit = lookupLocal({ text: "quà", direction: "vi_to_en" });
    expect(hit.ok).toBe(true);
    if (!hit.ok) return;
    expect(hit.kind).toBe("word");
    expect(hit.translation.toLowerCase()).toMatch(/gift|present/);
    expect(hit.example?.vi).toMatch(/quà/i);
    expect(hit.source).toBe("local");
  });

  it("looks up Con ăn cơm chưa?", () => {
    const hit = lookupLocal({
      text: "Con ăn cơm chưa?",
      direction: "vi_to_en",
    });
    expect(hit.ok).toBe(true);
    if (!hit.ok) return;
    expect(hit.kind).toBe("sentence");
    expect(hit.translation.toLowerCase()).toMatch(/eaten|eat/);
  });

  it("changes Have you eaten yet? when the addressee changes", () => {
    const child = lookupLocal({
      text: "Have you eaten yet?",
      direction: "en_to_vi",
      context: "child",
    });
    const mother = lookupLocal({
      text: "Have you eaten yet?",
      direction: "en_to_vi",
      context: "mother",
    });
    const friend = lookupLocal({
      text: "Have you eaten yet?",
      direction: "en_to_vi",
      context: "friend",
    });
    expect(child.ok && child.translation).toBe("Con ăn cơm chưa?");
    expect(mother.ok && mother.translation).toBe("Má ăn cơm chưa?");
    expect(friend.ok && friend.translation).toBe("Bạn ăn cơm chưa?");
  });

  it("applies To family context for I already ate", () => {
    const hit = lookupLocal({
      text: "I already ate",
      direction: "en_to_vi",
      context: "family",
    });
    expect(hit.ok).toBe(true);
    if (!hit.ok) return;
    expect(hit.translation).toMatch(/con ăn rồi/i);
    expect(hit.contextApplied).toBe("family");
  });

  it("swaps direction for pack word ăn", () => {
    const vi = lookupLocal({ text: "ăn", direction: "vi_to_en" });
    expect(vi.ok).toBe(true);
    if (!vi.ok) return;
    expect(vi.translation.toLowerCase()).toMatch(/eat/);

    const en = lookupLocal({ text: "eat", direction: "en_to_vi" });
    expect(en.ok).toBe(true);
    if (!en.ok) return;
    expect(en.translation).toMatch(/ăn/i);
  });

  it("looks up bây giờ as now", () => {
    const hit = lookupLocal({ text: "Bây giờ", direction: "vi_to_en" });
    expect(hit.ok).toBe(true);
    if (!hit.ok) return;
    expect(hit.translation.toLowerCase()).toMatch(/now/);
  });

  it("does not invent unknown text", () => {
    const miss = lookupLocal({
      text: "xyzzy not a real phrase 999",
      direction: "en_to_vi",
    });
    expect(miss.ok).toBe(false);
    if (miss.ok) return;
    expect(miss.code).toBe("not_found");
  });
});
