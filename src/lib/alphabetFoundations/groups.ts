/**
 * Alphabet Foundations — seven data-driven letter groups.
 * Teachers can reorder via `order`. Groups 1–2 are polished end-to-end;
 * 3–7 reuse the same micro-lesson pattern with audio review flags.
 */

import { alphabetNativePathForGrapheme } from "@/lib/alphabetAudio";
import { vocabAudioPathForPackId } from "@/lib/vocabulary/audio";

export type AudioReviewStatus = "native_reviewed" | "native_unreviewed" | "tts_fallback" | "missing";

export type AlphabetWordClip = {
  written: string;
  glossEn: string;
  /** Preferred native path when reviewed; null → TTS fallback with clear flag. */
  nativePath: string | null;
  audioStatus: AudioReviewStatus;
};

export type AlphabetChoice = {
  id: string;
  label: string;
  glossEn?: string;
};

export type AlphabetStep =
  | {
      kind: "hear";
      id: string;
      promptEn: string;
      promptVi?: string;
      target: string;
      glossEn?: string;
      nativePath: string | null;
      audioStatus: AudioReviewStatus;
    }
  | {
      kind: "choose";
      id: string;
      promptEn: string;
      promptVi?: string;
      /** Optional listen stem before choosing. */
      audio?: string;
      nativePath?: string | null;
      audioStatus?: AudioReviewStatus;
      choices: AlphabetChoice[];
      correctId: string;
      hintEn: string;
      /** Soft vowel-contrast tip (not a score). */
      vowelHintEn?: string;
    }
  | {
      kind: "say";
      id: string;
      promptEn: string;
      target: string;
      glossEn?: string;
      nativePath: string | null;
      audioStatus: AudioReviewStatus;
    }
  | {
      kind: "build";
      id: string;
      promptEn: string;
      /** Parts shown as tappable tiles that form the word. */
      tiles: string[];
      target: string;
      glossEn: string;
      nativePath: string | null;
      audioStatus: AudioReviewStatus;
      /** Optional tone preview on a familiar syllable (e.g. ba → bá). */
      tonePreview?: {
        base: string;
        toned: string;
        glossEn: string;
        tipEn: string;
        nativePath: string | null;
        audioStatus: AudioReviewStatus;
      };
    }
  | {
      kind: "recall";
      id: string;
      promptEn: string;
      choices: AlphabetChoice[];
      correctId: string;
      hintEn: string;
      /** When true, prefer reshuffling previously missed letter ids from progress. */
      reshuffleMisses?: boolean;
      missPool?: string[];
    }
  | {
      kind: "scene";
      id: string;
      promptEn: string;
      promptVi?: string;
      captionEn: string;
    };

export type AlphabetGroup = {
  id: string;
  order: number;
  titleEn: string;
  titleVi: string;
  durationMin: number;
  letters: string[];
  focusEn: string;
  /** Polished for pilot when true (groups 1–2). */
  polished: boolean;
  words: AlphabetWordClip[];
  steps: AlphabetStep[];
  /** Optional sing bonus only when a real clip exists. */
  singBonus?: {
    titleEn: string;
    target: string;
    nativePath: string | null;
    audioStatus: AudioReviewStatus;
  } | null;
};

function letterAudio(grapheme: string): Pick<AlphabetWordClip, "nativePath" | "audioStatus"> {
  const path = alphabetNativePathForGrapheme(grapheme);
  return {
    nativePath: path,
    // Letter clips exist on disk; Southern teacher still reviews before “verified” claims.
    audioStatus: path ? "native_unreviewed" : "tts_fallback",
  };
}

function vocabPack(written: string, glossEn: string, packId: number | null): AlphabetWordClip {
  if (packId == null) {
    return { written, glossEn, nativePath: null, audioStatus: "tts_fallback" };
  }
  return {
    written,
    glossEn,
    nativePath: vocabAudioPathForPackId(packId),
    audioStatus: "native_unreviewed",
  };
}

/** Group 1 — a b m o → ba, ma (polished). */
const GROUP_1: AlphabetGroup = {
  id: "g1",
  order: 1,
  titleEn: "a · b · m · o",
  titleVi: "Nhóm 1",
  durationMin: 3,
  letters: ["a", "b", "m", "o"],
  focusEn: "Open a and o with lips b/m — build ba and ma.",
  polished: true,
  words: [vocabPack("ba", "dad / three (context)", 6), vocabPack("ma", "ghost / cheek (context)", null)],
  steps: [
    {
      kind: "hear",
      id: "g1-hear-a",
      promptEn: "Hear a — open Southern “ah”.",
      promptVi: "Nghe a.",
      target: "a",
      glossEn: "open ah",
      ...letterAudio("a"),
    },
    {
      kind: "choose",
      id: "g1-choose-a",
      promptEn: "Which letter did you hear?",
      audio: "a",
      ...letterAudio("a"),
      choices: [
        { id: "a", label: "a", glossEn: "open ah" },
        { id: "o", label: "o", glossEn: "round aw" },
        { id: "e", label: "e", glossEn: "open eh" },
      ],
      correctId: "a",
      hintEn: "Mouth open — ah, not round o.",
      vowelHintEn: "a is open; o is round.",
    },
    {
      kind: "hear",
      id: "g1-hear-b",
      promptEn: "Hear b — lips together, then open.",
      promptVi: "Nghe b.",
      target: "b",
      glossEn: "bê",
      ...letterAudio("b"),
    },
    {
      kind: "say",
      id: "g1-say-ba",
      promptEn: "Say ba — one short take. Skip speaking if you prefer.",
      target: "ba",
      glossEn: "dad / three (context)",
      nativePath: vocabAudioPathForPackId(6),
      audioStatus: "native_unreviewed",
    },
    {
      kind: "build",
      id: "g1-build-ba",
      promptEn: "Build the word ba from its letters.",
      tiles: ["b", "a", "m", "o"],
      target: "ba",
      glossEn: "dad / three (context)",
      nativePath: vocabAudioPathForPackId(6),
      audioStatus: "native_unreviewed",
      tonePreview: {
        base: "ba",
        toned: "bá",
        glossEn: "paternal aunt (regional)",
        tipEn: "Same letters; sắc mark changes the tone — preview only, not a score.",
        nativePath: null,
        audioStatus: "tts_fallback",
      },
    },
    {
      kind: "build",
      id: "g1-build-ma",
      promptEn: "Build ma — m + a.",
      tiles: ["m", "a", "b", "o"],
      target: "ma",
      glossEn: "ghost / cheek (context)",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "recall",
      id: "g1-recall",
      promptEn: "Quick recall — which letters make ba?",
      choices: [
        { id: "ba", label: "b + a", glossEn: "ba" },
        { id: "ma", label: "m + a", glossEn: "ma" },
        { id: "bo", label: "b + o", glossEn: "bo" },
      ],
      correctId: "ba",
      hintEn: "Lips + open a.",
      reshuffleMisses: true,
      missPool: ["a", "b", "m", "o"],
    },
    {
      kind: "scene",
      id: "g1-scene",
      promptEn: "Optional scene",
      promptVi: "Cảnh nhỏ",
      captionEn: "A family photo: ba smiles. Soft atmosphere — no timer, no lives.",
    },
  ],
  singBonus: {
    titleEn: "Hum ba · ma (optional)",
    target: "ba",
    nativePath: vocabAudioPathForPackId(6),
    audioStatus: "native_unreviewed",
  },
};

/** Group 2 — ă â n t → ăn, âm (polished). */
const GROUP_2: AlphabetGroup = {
  id: "g2",
  order: 2,
  titleEn: "ă · â · n · t",
  titleVi: "Nhóm 2",
  durationMin: 3,
  letters: ["ă", "â", "n", "t"],
  focusEn: "Short ă vs soft â — vowels, not tones — then ăn and âm.",
  polished: true,
  words: [vocabPack("ăn", "to eat", 51), vocabPack("âm", "sound (context)", null)],
  steps: [
    {
      kind: "hear",
      id: "g2-hear-aw",
      promptEn: "Hear ă — short “uh”. It is a vowel letter, not a tone mark.",
      promptVi: "Nghe ă.",
      target: "ă",
      glossEn: "short uh",
      ...letterAudio("ă"),
    },
    {
      kind: "choose",
      id: "g2-choose-aw-aa",
      promptEn: "Which vowel is shorter / more central?",
      audio: "ă",
      ...letterAudio("ă"),
      choices: [
        { id: "aw", label: "ă", glossEn: "short uh" },
        { id: "aa", label: "â", glossEn: "soft deeper uh" },
        { id: "a", label: "a", glossEn: "open ah" },
      ],
      correctId: "aw",
      hintEn: "ă is brief — like the vowel in ăn.",
      vowelHintEn: "a / ă / â are three different vowel letters.",
    },
    {
      kind: "hear",
      id: "g2-hear-aa",
      promptEn: "Hear â — soft deeper “uh”. Still a vowel, not a tone.",
      promptVi: "Nghe â.",
      target: "â",
      glossEn: "soft uh",
      ...letterAudio("â"),
    },
    {
      kind: "say",
      id: "g2-say-an",
      promptEn: "Say ăn — to eat. Skip speaking if you prefer.",
      target: "ăn",
      glossEn: "to eat",
      nativePath: vocabAudioPathForPackId(51),
      audioStatus: "native_unreviewed",
    },
    {
      kind: "build",
      id: "g2-build-an",
      promptEn: "Build ăn from ă + n.",
      tiles: ["ă", "n", "â", "t"],
      target: "ăn",
      glossEn: "to eat",
      nativePath: vocabAudioPathForPackId(51),
      audioStatus: "native_unreviewed",
    },
    {
      kind: "build",
      id: "g2-build-am",
      promptEn: "Build âm — â + m (sound).",
      tiles: ["â", "m", "ă", "n"],
      target: "âm",
      glossEn: "sound (context)",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "recall",
      id: "g2-recall",
      promptEn: "Which word uses short ă?",
      choices: [
        { id: "an", label: "ăn", glossEn: "to eat" },
        { id: "am", label: "âm", glossEn: "sound" },
        { id: "a", label: "a", glossEn: "open ah" },
      ],
      correctId: "an",
      hintEn: "ăn uses ă, not â.",
      reshuffleMisses: true,
      missPool: ["ă", "â", "n", "t"],
    },
  ],
  singBonus: null,
};

/** Groups 3–7 — same pattern; audio mostly letter-native + TTS words pending review. */
const GROUP_3: AlphabetGroup = {
  id: "g3",
  order: 3,
  titleEn: "e · ê · i · y",
  titleVi: "Nhóm 3",
  durationMin: 3,
  letters: ["e", "ê", "i", "y"],
  focusEn: "Open e vs closed ê; i and y in the same vowel family.",
  polished: false,
  words: [vocabPack("em", "younger sibling / you (affectionate)", 5), vocabPack("bê", "letter name bê", null)],
  steps: [
    {
      kind: "hear",
      id: "g3-hear-e",
      promptEn: "Hear e — open “eh”.",
      target: "e",
      ...letterAudio("e"),
    },
    {
      kind: "choose",
      id: "g3-choose-e-ee",
      promptEn: "Pick the closed ê sound.",
      audio: "ê",
      ...letterAudio("ê"),
      choices: [
        { id: "ee", label: "ê", glossEn: "closed ay" },
        { id: "e", label: "e", glossEn: "open eh" },
        { id: "i", label: "i", glossEn: "ee" },
      ],
      correctId: "ee",
      hintEn: "ê is tighter than e.",
      vowelHintEn: "e vs ê — mouth opening is the contrast.",
    },
    {
      kind: "say",
      id: "g3-say-em",
      promptEn: "Say em. Skip speaking if you prefer.",
      target: "em",
      glossEn: "younger sibling / you",
      nativePath: vocabAudioPathForPackId(5),
      audioStatus: "native_unreviewed",
    },
    {
      kind: "build",
      id: "g3-build-em",
      promptEn: "Build em.",
      tiles: ["e", "m", "ê", "i"],
      target: "em",
      glossEn: "younger sibling / you",
      nativePath: vocabAudioPathForPackId(5),
      audioStatus: "native_unreviewed",
    },
    {
      kind: "build",
      id: "g3-build-be",
      promptEn: "Build bê — letter name.",
      tiles: ["b", "ê", "e", "y"],
      target: "bê",
      glossEn: "letter name bê",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "recall",
      id: "g3-recall",
      promptEn: "Which is closed ê?",
      choices: [
        { id: "ee", label: "ê" },
        { id: "e", label: "e" },
        { id: "y", label: "y" },
      ],
      correctId: "ee",
      hintEn: "Tighter mouth than e.",
      reshuffleMisses: true,
      missPool: ["e", "ê", "i", "y"],
    },
  ],
};

const GROUP_4: AlphabetGroup = {
  id: "g4",
  order: 4,
  titleEn: "ô · ơ · u · ư",
  titleVi: "Nhóm 4",
  durationMin: 3,
  letters: ["ô", "ơ", "u", "ư"],
  focusEn: "o-family and u-family: o/ô/ơ and u/ư contrasts.",
  polished: false,
  words: [
    vocabPack("tô", "bowl / to toast (context)", null),
    vocabPack("mơ", "to dream", null),
    vocabPack("tư", "private / four (Sino context)", null),
  ],
  steps: [
    {
      kind: "hear",
      id: "g4-hear-oo",
      promptEn: "Hear ô — closed “oh”. Contrast with open o and horn ơ.",
      target: "ô",
      ...letterAudio("ô"),
    },
    {
      kind: "choose",
      id: "g4-choose-round",
      promptEn: "Which is flat-lipped ơ?",
      audio: "ơ",
      ...letterAudio("ơ"),
      choices: [
        { id: "ow", label: "ơ", glossEn: "flat uh" },
        { id: "oo", label: "ô", glossEn: "closed oh" },
        { id: "u", label: "u", glossEn: "oo" },
      ],
      correctId: "ow",
      hintEn: "ơ keeps lips flat.",
      vowelHintEn: "o / ô / ơ are three roundness steps.",
    },
    {
      kind: "say",
      id: "g4-say-to",
      promptEn: "Say tô. Skip speaking if you prefer.",
      target: "tô",
      glossEn: "bowl (context)",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "build",
      id: "g4-build-mo",
      promptEn: "Build mơ.",
      tiles: ["m", "ơ", "ô", "ư"],
      target: "mơ",
      glossEn: "to dream",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "build",
      id: "g4-build-tu",
      promptEn: "Build tư — u with horn.",
      tiles: ["t", "ư", "u", "ô"],
      target: "tư",
      glossEn: "private (context)",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "recall",
      id: "g4-recall",
      promptEn: "u vs ư — which has the horn?",
      choices: [
        { id: "uw", label: "ư" },
        { id: "u", label: "u" },
        { id: "oo", label: "ô" },
      ],
      correctId: "uw",
      hintEn: "ư looks like u with a horn.",
      reshuffleMisses: true,
      missPool: ["ô", "ơ", "u", "ư"],
    },
  ],
};

const GROUP_5: AlphabetGroup = {
  id: "g5",
  order: 5,
  titleEn: "c · k · g · h",
  titleVi: "Nhóm 5",
  durationMin: 3,
  letters: ["c", "k", "g", "h"],
  focusEn: "Spelling in context: ca vs kê; g before a; h lightly.",
  polished: false,
  words: [vocabPack("ca", "to sing / case (context)", null), vocabPack("kê", "ke (context)", null)],
  steps: [
    {
      kind: "hear",
      id: "g5-hear-c",
      promptEn: "Hear c — used before a, o, u (ca).",
      target: "c",
      ...letterAudio("c"),
    },
    {
      kind: "choose",
      id: "g5-choose-ck",
      promptEn: "Before ê, which letter do we write?",
      choices: [
        { id: "k", label: "k + ê → kê", glossEn: "k before e/ê/i" },
        { id: "c", label: "c + ê", glossEn: "not used before ê" },
        { id: "g", label: "g + ê", glossEn: "needs gh before ê" },
      ],
      correctId: "k",
      hintEn: "c before a/o/u; k before e/ê/i.",
    },
    {
      kind: "say",
      id: "g5-say-ca",
      promptEn: "Say ca. Skip speaking if you prefer.",
      target: "ca",
      glossEn: "to sing (context)",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "build",
      id: "g5-build-ca",
      promptEn: "Build ca.",
      tiles: ["c", "a", "k", "h"],
      target: "ca",
      glossEn: "to sing (context)",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "build",
      id: "g5-build-ke",
      promptEn: "Build kê — spelling with k.",
      tiles: ["k", "ê", "c", "g"],
      target: "kê",
      glossEn: "kê (context)",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "recall",
      id: "g5-recall",
      promptEn: "ca uses which first letter?",
      choices: [
        { id: "c", label: "c" },
        { id: "k", label: "k" },
        { id: "g", label: "g" },
      ],
      correctId: "c",
      hintEn: "Before a → c.",
      reshuffleMisses: true,
      missPool: ["c", "k", "g", "h"],
    },
  ],
};

const GROUP_6: AlphabetGroup = {
  id: "g6",
  order: 6,
  titleEn: "d · đ · l · r",
  titleVi: "Nhóm 6",
  durationMin: 3,
  letters: ["d", "đ", "l", "r"],
  focusEn: "Southern examples for d/đ/l/r — no forced Northern trill.",
  polished: false,
  words: [
    vocabPack("da", "skin / youth (context)", null),
    vocabPack("đi", "to go", null),
    vocabPack("la", "to shout (context)", null),
  ],
  steps: [
    {
      kind: "hear",
      id: "g6-hear-dd",
      promptEn: "Hear đ — crossbar d (đèn). Different from Southern soft d.",
      target: "đ",
      ...letterAudio("đ"),
    },
    {
      kind: "choose",
      id: "g6-choose-d-dd",
      promptEn: "Which letter has the crossbar?",
      choices: [
        { id: "dd", label: "đ", glossEn: "đê" },
        { id: "d", label: "d", glossEn: "Southern soft d" },
        { id: "l", label: "l", glossEn: "e-lờ" },
      ],
      correctId: "dd",
      hintEn: "đ looks like d with a stroke.",
    },
    {
      kind: "say",
      id: "g6-say-di",
      promptEn: "Say đi (to go). Skip speaking if you prefer.",
      target: "đi",
      glossEn: "to go",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "build",
      id: "g6-build-di",
      promptEn: "Build đi.",
      tiles: ["đ", "i", "d", "r"],
      target: "đi",
      glossEn: "to go",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "recall",
      id: "g6-recall",
      promptEn: "Southern r — pick the letter (no forced Northern roll).",
      choices: [
        { id: "r", label: "r", glossEn: "Southern soft" },
        { id: "l", label: "l" },
        { id: "d", label: "d" },
      ],
      correctId: "r",
      hintEn: "Learn the Southern model you will hear in Saigon.",
      reshuffleMisses: true,
      missPool: ["d", "đ", "l", "r"],
    },
  ],
};

const GROUP_7: AlphabetGroup = {
  id: "g7",
  order: 7,
  titleEn: "p · q · s · v · x",
  titleVi: "Nhóm 7",
  durationMin: 3,
  letters: ["p", "q", "s", "v", "x"],
  focusEn: "qu as in qua — contextual, not invented isolated q drills.",
  polished: false,
  words: [vocabPack("qua", "to cross / through", null), vocabPack("xa", "far", null)],
  steps: [
    {
      kind: "hear",
      id: "g7-hear-q",
      promptEn: "Hear q — almost always with u as qu (qua).",
      target: "q",
      ...letterAudio("q"),
    },
    {
      kind: "choose",
      id: "g7-choose-qu",
      promptEn: "How do we read q before a vowel?",
      choices: [
        { id: "qua", label: "qu + a → qua", glossEn: "whole digraph" },
        { id: "q-only", label: "q alone", glossEn: "not used in isolation" },
        { id: "ku", label: "k + u", glossEn: "different spelling" },
      ],
      correctId: "qua",
      hintEn: "Think qu as one piece — qua.",
    },
    {
      kind: "say",
      id: "g7-say-qua",
      promptEn: "Say qua. Skip speaking if you prefer.",
      target: "qua",
      glossEn: "to cross / through",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "build",
      id: "g7-build-qua",
      promptEn: "Build qua — qu + a.",
      tiles: ["qu", "a", "q", "x"],
      target: "qua",
      glossEn: "to cross / through",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "build",
      id: "g7-build-xa",
      promptEn: "Build xa.",
      tiles: ["x", "a", "s", "v"],
      target: "xa",
      glossEn: "far",
      nativePath: null,
      audioStatus: "tts_fallback",
    },
    {
      kind: "recall",
      id: "g7-recall",
      promptEn: "Which pattern uses q?",
      choices: [
        { id: "qua", label: "qua" },
        { id: "xa", label: "xa" },
        { id: "sa", label: "sa" },
      ],
      correctId: "qua",
      hintEn: "q rides with u.",
      reshuffleMisses: true,
      missPool: ["p", "q", "s", "v", "x"],
    },
  ],
};

/** Teacher-reorderable list (sorted by `order` at read time). */
export const ALPHABET_GROUPS: AlphabetGroup[] = [
  GROUP_1,
  GROUP_2,
  GROUP_3,
  GROUP_4,
  GROUP_5,
  GROUP_6,
  GROUP_7,
];

export function listAlphabetGroups(): AlphabetGroup[] {
  return [...ALPHABET_GROUPS].sort((a, b) => a.order - b.order);
}

export function getAlphabetGroup(id: string): AlphabetGroup | undefined {
  return ALPHABET_GROUPS.find((g) => g.id === id);
}

export function nextAlphabetGroup(id: string): AlphabetGroup | undefined {
  const sorted = listAlphabetGroups();
  const idx = sorted.findIndex((g) => g.id === id);
  if (idx < 0) return undefined;
  return sorted[idx + 1];
}

/** All 29 letters appear across the seven groups. */
export function lettersCoveredByGroups(): string[] {
  return listAlphabetGroups().flatMap((g) => g.letters);
}
