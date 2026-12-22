import { afterEach, describe, expect, it } from "vitest";
import {
  beginAlignJob,
  beginLearnerAlignJob,
  endAlignJob,
  endLearnerAlignJob,
} from "./alignGuard";

describe("align locks", () => {
  afterEach(() => {
    endAlignJob();
    endLearnerAlignJob();
  });

  it("lets an admin job start while a learner job is running", () => {
    expect(beginLearnerAlignJob("guest")).toEqual({ ok: true });
    expect(beginAlignJob("admin")).toEqual({ ok: true });
  });

  it("still allows only one learner job at a time", () => {
    expect(beginLearnerAlignJob("a")).toEqual({ ok: true });
    expect(beginLearnerAlignJob("b")).toEqual({ ok: false, error: "align_busy" });
  });
});
