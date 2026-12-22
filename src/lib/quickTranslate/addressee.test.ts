import { describe, expect, it } from "vitest";
import { applyAddresseePronouns, parseTranslateContext } from "./addressee";
import { lookupLocal } from "./localDictionary";

describe("quick translate addressee pronouns", () => {
  it("accepts only known listeners", () => {
    expect(parseTranslateContext("mother")).toBe("mother");
    expect(parseTranslateContext("grandma")).toBe("neutral");
  });

  it("rewrites you and I for Mom, an older woman, and a friend", () => {
    expect(applyAddresseePronouns("Have you eaten yet?", "Bạn đã ăn chưa?", "mother").text).toBe(
      "Má đã ăn chưa?",
    );
    expect(applyAddresseePronouns("I already ate", "Tôi đã ăn rồi", "mother").text).toBe(
      "Con đã ăn rồi",
    );
    expect(applyAddresseePronouns("Thank you", "Cảm ơn bạn", "chi").text).toBe("Cảm ơn chị");
    expect(applyAddresseePronouns("I am fine", "Tôi khỏe", "anh").text).toBe("Em khỏe");
    expect(applyAddresseePronouns("Thank you", "Cảm ơn bạn", "friend").text).toBe("Cảm ơn bạn");
  });

  it("does not rewrite when the listener is not specified", () => {
    expect(applyAddresseePronouns("Thank you", "Cảm ơn bạn", "neutral").text).toBe("Cảm ơn bạn");
  });

  it("uses the lesson line when the learner picks Mom or a kid", () => {
    const mom = lookupLocal({
      text: "Have you eaten yet?",
      direction: "en_to_vi",
      context: "mother",
    });
    const kid = lookupLocal({
      text: "Have you eaten yet?",
      direction: "en_to_vi",
      context: "child",
    });
    expect(mom.ok && mom.translation).toBe("Má ăn cơm chưa?");
    expect(kid.ok && kid.translation).toBe("Con ăn cơm chưa?");
  });
});
