/**
 * Daily Review prompts. Skill ids stay internal — learners see and hear the Vietnamese form.
 */

import { listUnit1Lessons } from "@/lib/journey/unit1Lessons";
import { listUnit2Lessons } from "@/lib/journey/unit2Lessons";
import { ALL_LETTERS, type LetterLesson } from "@/lib/letters";
import { getPackWord } from "@/lib/vocabulary/catalog";
import { getSkill } from "./skills";
import type { PathExercise } from "./types";

export type ReviewPrompt = {
  labelVi: string;
  labelEn: string;
  listenText: string;
  written: string;
  phoneticHint?: string;
};

const LETTER_BY_ID = new Map(ALL_LETTERS.map((letter) => [letter.id, letter]));

/** Letter names already used by the early Daily Review cards. */
const LETTER_LISTEN: Record<string, string> = {
  "letter-a": "a",
  "letter-b": "bờ",
  "letter-o": "o",
};

const WORDS: Record<string, { written: string; labelEn: string }> = {
  "vocab-bo": { written: "bò", labelEn: "cow, beef" },
  "vocab-ba-ma": { written: "ba", labelEn: "dad, three" },
  "tone-ngang": { written: "ba", labelEn: "Level tone (ngang)" },
  "tone-sac": { written: "bá", labelEn: "Rising tone (sắc)" },
  "tone-huyen": { written: "bà", labelEn: "Falling tone (huyền)" },
  "tone-hoi": { written: "bả", labelEn: "Dipping tone (hỏi)" },
  "tone-nga": { written: "bã", labelEn: "Broken rising tone (ngã)" },
  "tone-nang": { written: "bạ", labelEn: "Heavy tone (nặng)" },
};

/**
 * Skills that cover a whole set. Each member has its own card, so a card for
 * the set would only repeat one of them or show a category name.
 */
const SET_SKILLS = new Set([
  "tone-six-ba",
  "tone-six-ma",
  "tone-pair-ba",
  "tone-srs",
  "danh-van-early",
  "vocab-ba",
  "vocab-everyday",
  "u1-dialogue",
]);

const VOWEL_LETTER_ID: Record<string, string> = {
  "vowel-a-breve": "a-breve",
  "vowel-a-circum": "a-circumflex",
  "vowel-e-circum": "e-circumflex",
  "vowel-o-circum": "o-circumflex",
  "vowel-o-horn": "o-horn",
  "vowel-u-horn": "u-horn",
};

function letterPrompt(letter: LetterLesson, skillId: string): ReviewPrompt {
  return {
    labelVi: letter.grapheme,
    labelEn: `Letter ${letter.grapheme} · ${letter.soundHint}`,
    listenText: LETTER_LISTEN[skillId] ?? letter.listenText,
    written: letter.grapheme,
    phoneticHint: letter.phoneticHint,
  };
}

function letterForSkill(skillId: string): LetterLesson | undefined {
  for (const prefix of ["letter-", "digraph-"]) {
    if (skillId.startsWith(prefix)) return LETTER_BY_ID.get(skillId.slice(prefix.length));
  }
  const vowelId = VOWEL_LETTER_ID[skillId];
  return vowelId ? LETTER_BY_ID.get(vowelId) : undefined;
}

function journeyExercises(): PathExercise[] {
  return [...listUnit1Lessons(), ...listUnit2Lessons()].flatMap((lesson) => lesson.exercises);
}

function journeyPrompt(skillId: string): ReviewPrompt | null {
  const hits = journeyExercises().filter(
    (exercise) =>
      exercise.skillIds.includes(skillId) &&
      exercise.skillIds.every((id) => id === skillId || id === "speak-compare" || id === "write-trace"),
  );
  const preferred =
    hits.find(
      (exercise) => exercise.type === "hear-sound" && (exercise.targetWritten || exercise.audioUtterance),
    ) ?? hits.find((exercise) => exercise.targetWritten || exercise.audioUtterance);
  const written = preferred?.targetWritten?.trim() || preferred?.audioUtterance?.trim();
  if (!written) return null;
  const listenText = preferred?.audioUtterance?.trim() || written;
  const gloss = preferred?.targetGlossEn?.trim();
  return {
    labelVi: written,
    labelEn: gloss || written,
    listenText,
    written,
  };
}

function looksLikeSkillId(text: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(text);
}

/**
 * Learner-facing review card for a due skill.
 * Returns null when the skill is a practice mechanic or has no Vietnamese form to hear.
 */
export function reviewPromptForSkill(skillId: string): ReviewPrompt | null {
  if (SET_SKILLS.has(skillId)) return null;

  const letter = letterForSkill(skillId);
  if (letter) return letterPrompt(letter, skillId);

  const vocab = WORDS[skillId];
  if (vocab) {
    return {
      labelVi: vocab.written,
      labelEn: vocab.labelEn,
      listenText: vocab.written,
      written: vocab.written,
    };
  }

  if (skillId.startsWith("pack-v-")) {
    const word = getPackWord(skillId.replace("pack-v-", "v"));
    if (!word) return null;
    return {
      labelVi: word.vi,
      labelEn: word.en,
      listenText: word.vi,
      written: word.vi,
    };
  }

  const fromJourney = journeyPrompt(skillId);
  if (fromJourney) return fromJourney;

  const skill = getSkill(skillId);
  if (!skill || looksLikeSkillId(skill.labelVi)) return null;
  if (skill.kind === "tone" || skill.kind === "vocab" || skill.kind === "letter") {
    return {
      labelVi: skill.labelVi,
      labelEn: skill.labelEn,
      listenText: skill.labelVi,
      written: skill.labelVi,
    };
  }

  // Pattern and listening skills are practiced in lessons, not spoken as a word.
  return null;
}
