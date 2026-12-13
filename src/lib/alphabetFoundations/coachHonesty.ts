/**
 * Alphabet Foundations pronunciation coach honesty helpers.
 * Sound match = soft hint only. Tone = 6 categories with Southern hỏi/ngã merger note.
 * Pitch = relative contours when reliable; abstain on bad audio. Never invent % from STT confidence.
 */

import type { ContourVerdict } from "@/lib/pronunciation/coachTypes";
import type { ViPronunciationFeedback } from "@/lib/vi/feedback";

export const SOUTHERN_TONE_NOTE =
  "Southern hỏi / ngã often merge in speech — we still teach six written tone categories.";

export type AlphabetCoachCue = {
  /** At most one coaching cue for the UI. */
  cueEn: string;
  /** Separate soft sound-match hint — never a % score. */
  soundMatchHintEn: string | null;
  toneNoteEn: string | null;
  pitchGuideEn: string | null;
  abstained: boolean;
};

export function audioQualityAbstain(reason: "clipped" | "noisy" | "unvoiced" | "short" | "clean"): {
  abstain: boolean;
  labelEn: string;
} {
  if (reason === "clean") {
    return { abstain: false, labelEn: "Audio usable for a soft pitch guide" };
  }
  const labels: Record<"clipped" | "noisy" | "unvoiced" | "short", string> = {
    clipped: "Audio clipped — pitch guide abstains",
    noisy: "Too noisy — pitch guide abstains",
    unvoiced: "Little voiced speech — pitch guide abstains",
    short: "Take too short — pitch guide abstains",
  };
  return { abstain: true, labelEn: labels[reason] };
}

/**
 * Build a single honest cue from Deepgram match feedback + optional pitch verdict.
 * Local-first; disclose server when transcript came from Deepgram.
 */
export function buildAlphabetCoachCue(args: {
  feedback: ViPronunciationFeedback | null;
  pitchVerdict?: ContourVerdict | null;
  audioReason?: "clipped" | "noisy" | "unvoiced" | "short" | "clean";
  usedServerStt?: boolean;
}): AlphabetCoachCue {
  const quality = audioQualityAbstain(args.audioReason ?? "clean");
  const match = args.feedback?.match ?? null;
  let soundMatchHintEn: string | null = null;
  if (match === true) {
    soundMatchHintEn = "Sound match: transcript lined up with the target (soft hint — not a score).";
  } else if (match === false) {
    soundMatchHintEn = "Sound match: transcript did not line up — try once more, or Skip speaking.";
  }

  const pitchGuideEn =
    quality.abstain || !args.pitchVerdict || args.pitchVerdict === "inconclusive"
      ? quality.abstain
        ? quality.labelEn
        : "Pitch guide unavailable — relative contours need clearer audio."
      : args.pitchVerdict === "plausible"
        ? "Pitch guide: contour looks plausible vs the model (relative — not a %)."
        : "Pitch guide: contour looks unlikely vs the model (relative — not a %).";

  const usedServer = args.usedServerStt ?? Boolean(args.feedback && args.feedback.status !== "unavailable");
  const disclose = usedServer ? " Match checked via Deepgram VI on the server." : " Local-first cues when possible.";

  const cueEn =
    soundMatchHintEn ??
    (quality.abstain
      ? `${quality.labelEn}.${disclose}`
      : `One tip: listen again, then try a short clear take.${disclose}`);

  return {
    cueEn,
    soundMatchHintEn,
    toneNoteEn: SOUTHERN_TONE_NOTE,
    pitchGuideEn,
    abstained: quality.abstain || args.pitchVerdict === "inconclusive" || !args.pitchVerdict,
  };
}

export function audioStatusLabel(
  status: "native_reviewed" | "native_unreviewed" | "tts_fallback" | "missing",
): string {
  switch (status) {
    case "native_reviewed":
      return "Teacher-reviewed clip";
    case "native_unreviewed":
      return "Native clip · pending Southern teacher review";
    case "tts_fallback":
      return "TTS fallback · not a verified teaching take";
    case "missing":
      return "Audio missing · listen skipped";
  }
}
