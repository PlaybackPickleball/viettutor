import { describe, expect, it } from "vitest";
import {
  SAIGON_CAFE_LESSON_ID,
  SAIGON_CAFE_NEXT_LESSON_ID,
  gradeXinChaoGreeting,
  tilesMatchGreeting,
  xinChaoTileBank,
} from "./saigonCafeXinChao";

describe("Saigon café Xin chào pilot", () => {
  it("keeps the guided lesson id and next lesson", () => {
    expect(SAIGON_CAFE_LESSON_ID).toBe("u1-l01");
    expect(SAIGON_CAFE_NEXT_LESSON_ID).toBe("u1-l02");
  });

  it("accepts full accented Xin chào (NFC)", () => {
    expect(gradeXinChaoGreeting("Xin chào").ok).toBe(true);
    expect(gradeXinChaoGreeting("xin chào".normalize("NFC")).ok).toBe(true);
    expect(gradeXinChaoGreeting("  Xin   chào ").ok).toBe(true);
  });

  it("hints when huyền is missing on chào", () => {
    const grade = gradeXinChaoGreeting("xin chao");
    expect(grade.ok).toBe(false);
    expect(grade.hint).toMatch(/huyền mark: chào/i);
  });

  it("does not accept wrong phrases as the greeting", () => {
    expect(gradeXinChaoGreeting("a").ok).toBe(false);
    expect(gradeXinChaoGreeting("Cảm ơn").ok).toBe(false);
    expect(gradeXinChaoGreeting("ba").ok).toBe(false);
  });

  it("matches tile order Xin + chào", () => {
    expect(tilesMatchGreeting(["Xin", "chào"])).toBe(true);
    expect(tilesMatchGreeting(["chào", "Xin"])).toBe(false);
    expect(xinChaoTileBank(1)).toContain("Xin");
    expect(xinChaoTileBank(1)).toContain("chào");
  });
});
