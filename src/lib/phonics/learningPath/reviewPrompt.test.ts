import { describe, expect, it } from "vitest";
import { reviewPromptForSkill } from "./reviewPrompt";

describe("reviewPromptForSkill", () => {
  it("shows and speaks â for the Unit 1 circumflex skill", () => {
    const prompt = reviewPromptForSkill("letter-a-circumflex");
    expect(prompt?.labelVi).toBe("â");
    expect(prompt?.listenText).toBe("â");
    expect(prompt?.written).toBe("â");
    expect(prompt?.labelEn).toMatch(/â/);
    expect(prompt?.labelVi).not.toMatch(/letter-a-circumflex/);
    expect(prompt?.listenText).not.toMatch(/circumflex/);
  });

  it("keeps the early letter and word cards", () => {
    expect(reviewPromptForSkill("letter-a")?.listenText).toBe("a");
    expect(reviewPromptForSkill("letter-b")?.written).toBe("b");
    expect(reviewPromptForSkill("letter-b")?.listenText).toBe("bờ");
    expect(reviewPromptForSkill("vocab-bo")?.written).toBe("bò");
  });

  it("reviews ă, ấm, and Xin chào from the Journey lessons", () => {
    expect(reviewPromptForSkill("letter-a-breve")?.written).toBe("ă");
    expect(reviewPromptForSkill("word-am")?.listenText).toBe("ấm");
    expect(reviewPromptForSkill("phrase-xin-chao")?.listenText).toBe("Xin chào");
  });

  it("does not turn handwriting or an unknown skill into a spoken slug", () => {
    expect(reviewPromptForSkill("write-trace")).toBeNull();
    expect(reviewPromptForSkill("letter-not-a-real-skill")).toBeNull();
  });

  it("gives each tone its own word and names the tone", () => {
    const tones = ["ngang", "sac", "huyen", "hoi", "nga", "nang"].map((t) =>
      reviewPromptForSkill(`tone-${t}`),
    );
    expect(tones.map((t) => t?.written)).toEqual(["ba", "bá", "bà", "bả", "bã", "bạ"]);
    expect(tones[1]?.labelEn).toMatch(/rising/i);
  });

  it("shows a letter pair as letters and skips skills that only group others", () => {
    expect(reviewPromptForSkill("digraph-nh")?.written).toBe("nh");
    for (const id of ["tone-six-ma", "tone-srs", "vocab-everyday", "u1-dialogue"]) {
      expect(reviewPromptForSkill(id)).toBeNull();
    }
  });
});
