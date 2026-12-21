import { describe, expect, it } from "vitest";
import {
  getInboxMission,
  gradeInboxReply,
  listInboxMissions,
  normalizeInboxReply,
} from "./missions";
import {
  completeInboxMission,
  defaultFamilyInbox,
  inboxReviewDue,
  parseFamilyInbox,
  resolveInboxContinue,
  setInboxPathChoice,
} from "./progress";
import { memoryStore } from "@/lib/experience/store";

describe("family inbox missions", () => {
  it("ships three teacher-reviewable pilots in order", () => {
    const missions = listInboxMissions();
    expect(missions.map((m) => m.id)).toEqual(["dinner-ma", "heading-home", "visit-gift"]);
    expect(missions.every((m) => m.incoming.audio.status !== "native_reviewed")).toBe(true);
  });

  it("grades script and natural meaning without marking natural wrong", () => {
    const dinner = getInboxMission("dinner-ma")!;
    expect(gradeInboxReply(dinner, ["Dạ,", "con", "ăn", "rồi."], "").kind).toBe("script");
    expect(gradeInboxReply(dinner, ["Con", "ăn", "rồi."], "").kind).toBe("meaning");
    const notYet = gradeInboxReply(dinner, [], "Dạ, con chưa ăn.");
    expect(notYet.ok).toBe(true);
    expect(notYet.reactionEn).toMatch(/Nhớ ăn/);
    const eating = gradeInboxReply(dinner, ["Con", "đang", "ăn."], "");
    expect(eating.ok).toBe(true);
    expect(eating.reactionEn).toMatch(/ngon miệng/);
    const miss = gradeInboxReply(dinner, [], "con an roi");
    expect(miss.ok).toBe(false);
    expect(miss.tipEn).toMatch(/ă/);
  });

  it("does not mark the correct vowel before the learner answers", () => {
    const dinner = getInboxMission("dinner-ma")!;
    expect(dinner.decode.choices.some((choice) => /correct here/i.test(choice.glossEn ?? ""))).toBe(
      false,
    );
  });

  it("hints vowel and tone separately for về miss", () => {
    const home = getInboxMission("heading-home")!;
    const miss = gradeInboxReply(home, [], "con ve luc sau gio");
    expect(miss.tipEn).toMatch(/ê|huyền|về/i);
  });

  it("normalizes replies for meaning compare", () => {
    expect(normalizeInboxReply("  Dạ,  con ăn rồi. ")).toBe("dạ con ăn rồi");
  });

  it("keeps progress additive with delayed review and no double-complete churn", () => {
    const store = memoryStore();
    setInboxPathChoice(store, "heritage");
    completeInboxMission(store, "dinner-ma");
    completeInboxMission(store, "dinner-ma");
    const state = parseFamilyInbox(store.getItem("ami-lingua.family-inbox.v1"));
    expect(state.missions["dinner-ma"]?.completed).toBe(true);
    expect(state.missions["dinner-ma"]?.reviewDueDate).toBeTruthy();
    const cont = resolveInboxContinue(state);
    expect(cont.missionId).toBe("heading-home");
    const due = inboxReviewDue(state, state.missions["dinner-ma"]!.reviewDueDate!);
    expect(due.some((d) => d.missionId === "dinner-ma")).toBe(true);
    expect(defaultFamilyInbox().pathChoice).toBeNull();
  });
});
