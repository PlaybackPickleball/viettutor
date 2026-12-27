/**
 * Heritage / “already speak some” written + listening check.
 * Correct answers may place past familiar groups for review-anytime unlock.
 * Never infers speaking mastery from this check.
 */

import { alphabetNativePathForGrapheme } from "@/lib/alphabetAudio";
import type { AudioReviewStatus } from "./groups";
import { listAlphabetGroups } from "./groups";
import type { PlacementResult } from "./progress";

export type PlacementQuestion = {
  id: string;
  /** Maps to group familiarity when answered correctly. */
  groupId: string;
  promptEn: string;
  /** Optional listen stem (no mic). */
  audio?: string;
  nativePath?: string | null;
  audioStatus?: AudioReviewStatus;
  choices: { id: string; label: string }[];
  correctId: string;
};

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: "p-g1",
    groupId: "g1",
    promptEn: "Which letters make the word ba?",
    choices: [
      { id: "ba", label: "b + a" },
      { id: "ma", label: "m + a" },
      { id: "bo", label: "b + o" },
    ],
    correctId: "ba",
  },
  {
    id: "p-g2",
    groupId: "g2",
    promptEn: "ă and â are…",
    choices: [
      { id: "vowels", label: "Vowel letters (not tones)" },
      { id: "tones", label: "Tone marks" },
      { id: "consonants", label: "Consonants" },
    ],
    correctId: "vowels",
  },
  {
    id: "p-g3",
    groupId: "g3",
    promptEn: "Which is the closed ê?",
    audio: "ê",
    nativePath: alphabetNativePathForGrapheme("ê"),
    audioStatus: "native_unreviewed",
    choices: [
      { id: "ee", label: "ê" },
      { id: "e", label: "e" },
      { id: "i", label: "i" },
    ],
    correctId: "ee",
  },
  {
    id: "p-g5",
    groupId: "g5",
    promptEn: "Before ê we usually write…",
    choices: [
      { id: "k", label: "k (kê)" },
      { id: "c", label: "c" },
      { id: "q", label: "q alone" },
    ],
    correctId: "k",
  },
  {
    id: "p-g7",
    groupId: "g7",
    promptEn: "q appears in words as…",
    choices: [
      { id: "qu", label: "qu + vowel (qua)" },
      { id: "q", label: "q by itself as a drill" },
      { id: "k", label: "always rewritten as k" },
    ],
    correctId: "qu",
  },
];

/**
 * Score placement: consecutive early groups with correct answers can be skipped
 * as “familiar for written/listening”. Gaps stop the streak.
 */
export function scorePlacement(
  answers: Record<string, string>,
  nowIso: string = new Date().toISOString(),
): PlacementResult {
  const byGroup = new Map(PLACEMENT_QUESTIONS.map((q) => [q.groupId, q]));
  const sorted = listAlphabetGroups();
  const familiarGroupIds: string[] = [];

  for (const g of sorted) {
    const q = byGroup.get(g.id);
    if (!q) {
      // No question for this group — stop streak so we don’t invent familiarity.
      break;
    }
    if (answers[q.id] === q.correctId) {
      familiarGroupIds.push(g.id);
    } else {
      break;
    }
  }

  const startGroup =
    familiarGroupIds.length === 0
      ? sorted[0]!
      : sorted.find((g) => !familiarGroupIds.includes(g.id)) ?? sorted[sorted.length - 1]!;

  return {
    startGroupId: startGroup.id,
    familiarGroupIds,
    completedAt: nowIso,
    noteEn:
      "This checked reading and listening. We did not measure speaking. You can review any group any time.",
  };
}
