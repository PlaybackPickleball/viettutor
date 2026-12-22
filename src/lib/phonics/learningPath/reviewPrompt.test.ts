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

  it("keeps registered tone and word-family skills readable", () => {
    expect(reviewPromptForSkill("tone-ngang")?.listenText).toBe("ba");
    expect(reviewPromptForSkill("vocab-ba")?.written).toMatch(/b[aáàảãạ]/);
  });
});
