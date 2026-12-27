/**
 * Letter names (tên chữ) vs spelling sounds (âm chữ / đánh vần).
 * Name clips are the existing 29 alphabet recordings.
 * Spelling-sound files are not on disk yet — playback speaks the sound text
 * and must never substitute the letter-name clip.
 */

import { alphabetNativePathForGrapheme } from "@/lib/alphabetAudio";
import { detectToneId, resolveSequence, toneNameVi } from "@/lib/phonics/engine";
import { getSyllableByWritten } from "@/lib/phonics/learningPath/syllables";
import { vocabAudioPathForPackId } from "@/lib/vocabulary/audio";
import { getChartLetter, type AlphabetChartLetter } from "./chart";
import type { AudioReviewStatus } from "./groups";
import { listAlphabetGroups } from "./groups";

export type AlphabetCue = {
  text: string;
  nativePath: string | null;
  status: AudioReviewStatus;
};

export type BlendExample = {
  grapheme: string;
  parts: string[];
  word: string;
  meaningEn: string;
  wordCue: AlphabetCue;
};

export type LetterTeach = {
  letter: AlphabetChartLetter;
  nameCue: AlphabetCue;
  soundCue: AlphabetCue;
  blend: BlendExample;
};

/** Recorded whole-word clips only when the written word matches exactly. */
const WORD_PACK: Record<string, number> = {
  ba: 6,
  cá: 48,
  cô: 16,
  đi: 56,
  ăn: 51,
  em: 5,
  về: 58,
};

const BLENDS: Record<string, { parts: string[]; word: string; meaningEn: string }> = {
  a: { parts: ["bờ", "a"], word: "ba", meaningEn: "dad" },
  ă: { parts: ["ă", "nờ"], word: "ăn", meaningEn: "to eat" },
  â: { parts: ["â", "mờ"], word: "âm", meaningEn: "sound" },
  b: { parts: ["bờ", "a"], word: "ba", meaningEn: "dad" },
  c: { parts: ["cờ", "a"], word: "cá", meaningEn: "fish" },
  d: { parts: ["dờ", "a"], word: "da", meaningEn: "skin" },
  đ: { parts: ["đờ", "i"], word: "đi", meaningEn: "to go" },
  e: { parts: ["e", "mờ"], word: "em", meaningEn: "younger sibling" },
  ê: { parts: ["vờ", "ê"], word: "về", meaningEn: "to return" },
  g: { parts: ["gờ", "a"], word: "gà", meaningEn: "chicken" },
  h: { parts: ["hờ", "a", "i"], word: "hai", meaningEn: "two" },
  i: { parts: ["đờ", "i"], word: "đi", meaningEn: "to go" },
  k: { parts: ["cờ", "ê"], word: "kê", meaningEn: "to list" },
  l: { parts: ["lờ", "a"], word: "lá", meaningEn: "leaf" },
  m: { parts: ["mờ", "a"], word: "ma", meaningEn: "ghost" },
  n: { parts: ["nờ", "a"], word: "na", meaningEn: "custard apple" },
  o: { parts: ["tờ", "o"], word: "to", meaningEn: "big" },
  ô: { parts: ["cờ", "ô"], word: "cô", meaningEn: "Miss / teacher" },
  ơ: { parts: ["mờ", "ơ"], word: "mơ", meaningEn: "to dream" },
  p: { parts: ["pờ", "i", "nờ"], word: "pin", meaningEn: "battery" },
  q: { parts: ["quờ", "a"], word: "qua", meaningEn: "to cross" },
  r: { parts: ["rờ", "a"], word: "ra", meaningEn: "to go out" },
  s: { parts: ["sờ", "a"], word: "sa", meaningEn: "to fall" },
  t: { parts: ["tờ", "a"], word: "ta", meaningEn: "we / I (literary)" },
  u: { parts: ["thờ", "u"], word: "thu", meaningEn: "autumn" },
  ư: { parts: ["tờ", "ư"], word: "tư", meaningEn: "four" },
  v: { parts: ["vờ", "ê"], word: "về", meaningEn: "to return" },
  x: { parts: ["xờ", "a"], word: "xa", meaningEn: "far" },
  y: { parts: ["lờ", "y"], word: "ly", meaningEn: "glass" },
};

/** The chart shows a tone step for A and B. Lessons keep ba, because tones come later. */
const CHART_BLENDS: typeof BLENDS = {
  a: { parts: ["bờ", "a"], word: "bá", meaningEn: "paternal aunt (regional)" },
  b: { parts: ["bờ", "a"], word: "bá", meaningEn: "paternal aunt (regional)" },
};

function cue(text: string, nativePath: string | null): AlphabetCue {
  return {
    text,
    nativePath,
    status: nativePath ? "native_unreviewed" : "tts_fallback",
  };
}

function wordCue(word: string): AlphabetCue {
  const packId = WORD_PACK[word];
  return cue(word, packId ? vocabAudioPathForPackId(packId) : null);
}

export function letterNameCue(grapheme: string): AlphabetCue | null {
  const letter = getChartLetter(grapheme);
  if (!letter) return null;
  return cue(letter.letterNameVi, alphabetNativePathForGrapheme(grapheme));
}

/** Vowel name and vowel sound are the same when the chart name is the letter itself. */
function vowelSoundSharesNameClip(grapheme: string): boolean {
  const letter = getChartLetter(grapheme);
  return Boolean(
    letter &&
      letter.kind === "vowel" &&
      letter.danhVanSound &&
      letter.letterNameVi === letter.danhVanSound,
  );
}

export function letterSoundCue(
  grapheme: string,
  opts?: { forChart?: boolean },
): AlphabetCue | null {
  const letter = getChartLetter(grapheme);
  if (!letter?.danhVanSound) return null;
  // Consonant name clips say bê, xê, ca… never the blending sound.
  // A vowel clip may be reused only when the spoken name is the vowel itself.
  // The alphabet chart must not play those letter-name clips.
  const nativePath =
    !opts?.forChart && vowelSoundSharesNameClip(grapheme)
      ? alphabetNativePathForGrapheme(grapheme)
      : null;
  return cue(letter.danhVanSound, nativePath);
}

/**
 * Chart spelling sequence from authored Southern Đánh Vần steps.
 * Prefers the learning-path syllable, then a verified engine sequence.
 * Does not invent a new blend; falls back to the chart parts and appends
 * the tone name only when that syllable already carries a tone mark.
 */
export function spellingSequenceParts(word: string, fallbackParts: string[]): string[] {
  const authored = getSyllableByWritten(word)?.sequence ?? null;
  const resolved = authored ?? (detectToneId(word) === "ngang" ? null : resolveSequence(word));
  if (resolved?.length) {
    const utterances = resolved.map((step) => step.utterance);
    if (utterances[utterances.length - 1] === word) {
      return utterances.slice(0, -1);
    }
  }
  const tone = detectToneId(word);
  if (tone === "ngang") return fallbackParts;
  const toneName = toneNameVi(tone);
  return fallbackParts.includes(toneName) ? fallbackParts : [...fallbackParts, toneName];
}

export function getLetterTeach(
  grapheme: string,
  opts?: { forChart?: boolean },
): LetterTeach | null {
  const letter = getChartLetter(grapheme);
  const blend = (opts?.forChart ? CHART_BLENDS[grapheme] : undefined) ?? BLENDS[grapheme];
  const nameCue = letterNameCue(grapheme);
  const soundCue = letterSoundCue(grapheme, opts);
  if (!letter || !blend || !nameCue || !soundCue) return null;
  return {
    letter,
    nameCue,
    soundCue,
    blend: {
      grapheme,
      parts: spellingSequenceParts(blend.word, blend.parts),
      word: blend.word,
      meaningEn: blend.meaningEn,
      wordCue: wordCue(blend.word),
    },
  };
}

const ALPHABET_TEACH_ORDER = [
  "a",
  "ă",
  "â",
  "b",
  "c",
  "d",
  "đ",
  "e",
  "ê",
  "g",
  "h",
  "i",
  "k",
  "l",
  "m",
  "n",
  "o",
  "ô",
  "ơ",
  "p",
  "q",
  "r",
  "s",
  "t",
  "u",
  "ư",
  "v",
  "x",
  "y",
] as const;

export function listLetterTeach(): LetterTeach[] {
  return ALPHABET_TEACH_ORDER.map((g) => getLetterTeach(g)).filter((x): x is LetterTeach => Boolean(x));
}

export const CONSONANT_NAME_SOUND: ReadonlyArray<{
  letter: string;
  name: string;
  sound: string;
}> = [
  { letter: "b", name: "bê", sound: "bờ" },
  { letter: "c", name: "xê", sound: "cờ" },
  { letter: "d", name: "dê", sound: "dờ" },
  { letter: "đ", name: "đê", sound: "đờ" },
  { letter: "g", name: "giê", sound: "gờ" },
  { letter: "h", name: "hát", sound: "hờ" },
  { letter: "k", name: "ca", sound: "cờ" },
  { letter: "l", name: "e-lờ", sound: "lờ" },
  { letter: "m", name: "em-mờ", sound: "mờ" },
  { letter: "n", name: "en-nờ", sound: "nờ" },
  { letter: "p", name: "pê", sound: "pờ" },
  { letter: "q", name: "quy", sound: "quờ" },
  { letter: "r", name: "e-rờ", sound: "rờ" },
  { letter: "s", name: "ét-sì", sound: "sờ" },
  { letter: "t", name: "tê", sound: "tờ" },
  { letter: "v", name: "vê", sound: "vờ" },
  { letter: "x", name: "ích-xì", sound: "xờ" },
];

export type NameSoundQuestion = {
  id: string;
  kind: "name" | "sound" | "blend" | "spell" | "type";
  promptEn: string;
  cue: AlphabetCue;
  /** Extra cues played in order before the answer, for blend items. */
  sequence?: AlphabetCue[];
  choices?: { id: string; label: string }[];
  correctId?: string;
  answerText?: string;
  explainEn: string;
};

function choiceLetters(letters: string[]): { id: string; label: string }[] {
  return letters.map((letter) => ({ id: letter, label: letter }));
}

/** Optional check after one alphabet group. Avoids C/K and I/Y sound traps. */
export function nameSoundPracticeForGroup(groupId: string): NameSoundQuestion[] {
  const group = listAlphabetGroups().find((g) => g.id === groupId);
  if (!group) return [];
  const letters = group.letters;
  const questions: NameSoundQuestion[] = [];

  const nameTarget = letters.find((g) => getChartLetter(g)?.kind === "consonant") ?? letters[0]!;
  const nameCue = letterNameCue(nameTarget);
  if (nameCue) {
    questions.push({
      id: `${groupId}-name`,
      kind: "name",
      promptEn: "Hear the letter name, then choose the letter.",
      cue: nameCue,
      choices: choiceLetters(letters),
      correctId: nameTarget,
      explainEn: `${nameTarget} is named ${nameCue.text}. The name identifies the letter. It is not the sound used to blend a word.`,
    });
  }

  const soundPool = letters.filter((g) => {
    if (g === "k" || g === "y" || g === "q") return false;
    return Boolean(letterSoundCue(g));
  });
  const soundTarget =
    soundPool.find((g) => getChartLetter(g)?.kind === "consonant") ?? soundPool[0];
  const soundCue = soundTarget ? letterSoundCue(soundTarget) : null;
  if (soundTarget && soundCue && soundPool.length >= 2) {
    const distinct = soundPool.filter((g, idx, all) => {
      const sound = letterSoundCue(g)?.text;
      return all.findIndex((other) => letterSoundCue(other)?.text === sound) === idx;
    });
    if (distinct.includes(soundTarget) && distinct.length >= 2) {
      questions.push({
        id: `${groupId}-sound`,
        kind: "sound",
        promptEn: "Hear the spelling sound, then choose the letter.",
        cue: soundCue,
        choices: choiceLetters([
          soundTarget,
          ...distinct.filter((g) => g !== soundTarget).slice(0, 3),
        ]),
        correctId: soundTarget,
        explainEn: `${soundCue.text} is the spelling sound for ${soundTarget}. Use this sound when you blend, not the letter name.`,
      });
    }
  }

  if (letters.includes("c") && letters.includes("k")) {
    questions.push({
      id: `${groupId}-ck`,
      kind: "spell",
      promptEn: "C and K can start the same sound. Which letter begins the word cá (fish)?",
      cue: wordCue("cá"),
      choices: [
        { id: "c", label: "c" },
        { id: "k", label: "k" },
      ],
      correctId: "c",
      explainEn: "Cá is written with c. K is used before e, ê, and i, as in kê. The sound is still cờ.",
    });
  }

  if (letters.includes("i") && letters.includes("y")) {
    questions.push({
      id: `${groupId}-iy`,
      kind: "spell",
      promptEn: "I and Y can sound the same. Which letter is written in đi (to go)?",
      cue: wordCue("đi"),
      choices: [
        { id: "i", label: "i" },
        { id: "y", label: "y" },
      ],
      correctId: "i",
      explainEn: "Đi is written with i. Y is a different letter, often at the end of a word, even when the vowel sound is the same.",
    });
  }

  if (letters.includes("q")) {
    questions.push({
      id: `${groupId}-qu`,
      kind: "spell",
      promptEn: "Q is taught with U. Which spelling starts qua?",
      cue: wordCue("qua"),
      choices: [
        { id: "qu", label: "qu" },
        { id: "q", label: "q alone" },
        { id: "cu", label: "cu" },
      ],
      correctId: "qu",
      explainEn: "Q is not blended alone. With u it is qu, and the spelling sound is quờ: quờ + a → qua.",
    });
  }

  const blendLetter =
    letters.find((g) => getLetterTeach(g)?.blend.wordCue.nativePath) ??
    letters.find((g) => getChartLetter(g)?.kind === "consonant") ??
    letters[0]!;
  const teach = getLetterTeach(blendLetter);
  if (teach) {
    const distractors = letters
      .map((g) => getLetterTeach(g)?.blend.word)
      .filter((word): word is string => typeof word === "string" && word !== teach.blend.word);
    const choices = [teach.blend.word, ...distractors.slice(0, 2)].map((word) => ({
      id: word,
      label: word,
    }));
    questions.push({
      id: `${groupId}-blend`,
      kind: "blend",
      promptEn: `Hear the parts, then choose the word. ${teach.blend.parts.join(" + ")} → ?`,
      cue: teach.soundCue,
      sequence: [
        ...teach.blend.parts.map((part) => cueForBlendPart(part)),
        teach.blend.wordCue,
      ],
      choices,
      correctId: teach.blend.word,
      explainEn: `${teach.blend.parts.join(" + ")} builds ${teach.blend.word}, ${teach.blend.meaningEn}. The whole word is spoken as one word, not as letter names.`,
    });
    questions.push({
      id: `${groupId}-type`,
      kind: "type",
      promptEn: "Hear the whole word, then type it.",
      cue: teach.blend.wordCue,
      answerText: teach.blend.word,
      explainEn: `${teach.blend.word} means ${teach.blend.meaningEn}. Type the letters you hear, including any tone mark.`,
    });
  }

  return questions;
}

export function cueForBlendPart(part: string, opts?: { forChart?: boolean }): AlphabetCue {
  const asLetter = getChartLetter(part);
  if (asLetter?.kind === "vowel") {
    return letterSoundCue(part, opts) ?? cue(part, null);
  }
  const consonant = CONSONANT_NAME_SOUND.find((row) => row.sound === part);
  if (consonant) return letterSoundCue(consonant.letter, opts) ?? cue(part, null);
  return cue(part, null);
}
