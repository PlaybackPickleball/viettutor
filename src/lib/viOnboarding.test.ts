import { describe, expect, it } from "vitest";
import { canLeaveViGoals, toggleViGoal, viOnboardingStartHref, viOnboardingTrack } from "./viOnboarding";

describe("vi onboarding goals", () => {
  it("requires at least one goal", () => {
    expect(canLeaveViGoals([])).toBe(false);
    expect(canLeaveViGoals(["alphabet"])).toBe(true);
  });

  it("toggles goals", () => {
    expect(toggleViGoal(["alphabet"], "songs")).toEqual(["alphabet", "songs"]);
    expect(toggleViGoal(["alphabet", "songs"], "alphabet")).toEqual(["songs"]);
  });

  it("starts family learners on Dinner with Má", () => {
    expect(viOnboardingStartHref(["family"])).toBe("/family-inbox/m/dinner-ma");
    expect(viOnboardingStartHref(["songs"])).toBe("/sing");
  });

  it("starts beginners on the alphabet and remembers the matching track", () => {
    expect(viOnboardingStartHref(["alphabet"])).toBe("/alphabet/g/g1");
    expect(viOnboardingStartHref(["alphabet", "songs"])).toBe("/alphabet/g/g1");
    expect(viOnboardingTrack(["alphabet", "songs"])).toBe("alphabet");
    expect(viOnboardingTrack(["family", "alphabet"])).toBe("family_inbox");
    expect(viOnboardingTrack(["travel"])).toBe("guided");
  });
});
