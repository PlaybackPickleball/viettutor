import { describe, expect, it } from "vitest";
import type { ViPronunciationFeedback } from "@/lib/vi/feedback";
import {
  audioQualityAbstain,
  audioStatusLabel,
  buildAlphabetCoachCue,
  SOUTHERN_TONE_NOTE,
} from "./coachHonesty";

const matchFeedback: ViPronunciationFeedback = {
  status: "match",
  provider: "deepgram",
  scoringAvailable: false,
  suitableForAutoGrade: true,
  overallScore: null,
  accuracyScore: null,
  fluencyScore: null,
  expectedText: "ba",
  recognizedText: "ba",
  match: true,
  tip: "Matched the written target.",
  toneScore: null,
  toneStatus: "not_validated",
};

describe("alphabet coach honesty", () => {
  it("abstains pitch guide on bad audio and never invents %", () => {
    for (const reason of ["clipped", "noisy", "unvoiced", "short"] as const) {
      expect(audioQualityAbstain(reason).abstain).toBe(true);
    }
    const cue = buildAlphabetCoachCue({
      feedback: null,
      pitchVerdict: "plausible",
      audioReason: "clipped",
      usedServerStt: false,
    });
    expect(cue.abstained).toBe(true);
    expect(cue.cueEn).not.toMatch(/%/);
    expect(cue.pitchGuideEn).toMatch(/abstain/i);
  });

  it("keeps Southern hỏi/ngã merger note and soft sound-match only", () => {
    expect(SOUTHERN_TONE_NOTE).toMatch(/hỏi|ngã/i);
    const cue = buildAlphabetCoachCue({
      feedback: matchFeedback,
      pitchVerdict: "plausible",
      audioReason: "clean",
      usedServerStt: false,
    });
    expect(cue.soundMatchHintEn).toMatch(/soft hint/i);
    expect(cue.soundMatchHintEn).not.toMatch(/\d+\s*%/);
    expect(cue.toneNoteEn).toBe(SOUTHERN_TONE_NOTE);
    expect(cue.cueEn).not.toMatch(/Deepgram/i);
  });

  it("labels unreviewed / TTS audio clearly", () => {
    expect(audioStatusLabel("tts_fallback")).toBe("Synthetic voice");
    // "Recorded voice" makes no claim that a teacher has checked it.
    expect(audioStatusLabel("native_unreviewed")).not.toMatch(/teacher|checked/i);
  });
});
