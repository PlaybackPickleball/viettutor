/**
 * Bảng chữ cái · 29 traditional letters — reference chart data.
 * Letter names vs đánh vần syllable use are labeled separately in UI.
 * Digraphs (ch nh ng…) are contextual patterns, not among the 29.
 */

import {
  ALPHABET_29_ORDER,
  ALPHABET_LETTER_ID_BY_GRAPHEME,
  alphabetNativePathForGrapheme,
  type Alphabet29Grapheme,
} from "@/lib/alphabetAudio";
import { getLetter } from "@/lib/letters";

export type AlphabetChartLetter = {
  grapheme: string;
  upper: string;
  lower: string;
  /** Traditional letter name (Southern teaching cue). */
  letterNameVi: string;
  letterNameEn: string;
  /** Đánh vần / syllable cue when appropriate (vowels ≈ themselves; consonants often +a). */
  danhVanSound: string | null;
  soundHintEn: string;
  /** Studio letter id when present (q has none — only in qu). */
  letterId: string | null;
  nativeAudioPath: string | null;
  /** Vowels include ă/â — not tones. */
  kind: "vowel" | "consonant";
};

const LETTER_META: Record<
  Alphabet29Grapheme,
  Omit<AlphabetChartLetter, "grapheme" | "upper" | "lower" | "letterId" | "nativeAudioPath">
> = {
  a: {
    letterNameVi: "a",
    letterNameEn: "a",
    danhVanSound: "a",
    soundHintEn: "open “ah”",
    kind: "vowel",
  },
  ă: {
    letterNameVi: "ă",
    letterNameEn: "ă — short vowel, not a tone mark",
    danhVanSound: "ă",
    soundHintEn: "short “uh” — a vowel, not the tone-marked á",
    kind: "vowel",
  },
  â: {
    letterNameVi: "â",
    letterNameEn: "â — vowel, not ơ and not a tone",
    danhVanSound: "â",
    soundHintEn: "soft deeper “uh” — a vowel, not the letter ơ",
    kind: "vowel",
  },
  b: {
    letterNameVi: "bê",
    letterNameEn: "bê",
    danhVanSound: "bờ",
    soundHintEn: "b as in ba",
    kind: "consonant",
  },
  c: {
    letterNameVi: "xê",
    letterNameEn: "xê / cờ",
    danhVanSound: "cờ",
    soundHintEn: "c before a, o, u — ca",
    kind: "consonant",
  },
  d: {
    letterNameVi: "dê",
    letterNameEn: "dê (Southern z/y feel)",
    danhVanSound: "dờ",
    soundHintEn: "Southern soft d — not đ",
    kind: "consonant",
  },
  đ: {
    letterNameVi: "đê",
    letterNameEn: "đê",
    danhVanSound: "đờ",
    soundHintEn: "crossbar d as in đèn",
    kind: "consonant",
  },
  e: {
    letterNameVi: "e",
    letterNameEn: "e",
    danhVanSound: "e",
    soundHintEn: "open “eh”",
    kind: "vowel",
  },
  ê: {
    letterNameVi: "ê",
    letterNameEn: "ê",
    danhVanSound: "ê",
    soundHintEn: "closed “ay”",
    kind: "vowel",
  },
  g: {
    letterNameVi: "giê",
    letterNameEn: "giê / gờ",
    danhVanSound: "gờ",
    soundHintEn: "g before a, o, u — gà",
    kind: "consonant",
  },
  h: {
    letterNameVi: "hát",
    letterNameEn: "hát",
    danhVanSound: "hờ",
    soundHintEn: "h as in ha",
    kind: "consonant",
  },
  i: {
    letterNameVi: "i ngắn",
    letterNameEn: "i (short i)",
    danhVanSound: "i",
    soundHintEn: "close “ee”",
    kind: "vowel",
  },
  k: {
    letterNameVi: "ca",
    letterNameEn: "ca / cờ",
    danhVanSound: "cờ",
    soundHintEn: "same basic sound as c, written k before e, ê, i — kê",
    kind: "consonant",
  },
  l: {
    letterNameVi: "e-lờ",
    letterNameEn: "e-lờ",
    danhVanSound: "lờ",
    soundHintEn: "l as in la",
    kind: "consonant",
  },
  m: {
    letterNameVi: "em-mờ",
    letterNameEn: "em-mờ",
    danhVanSound: "mờ",
    soundHintEn: "m as in ma",
    kind: "consonant",
  },
  n: {
    letterNameVi: "en-nờ",
    letterNameEn: "en-nờ",
    danhVanSound: "nờ",
    soundHintEn: "n as in na",
    kind: "consonant",
  },
  o: {
    letterNameVi: "o",
    letterNameEn: "o",
    danhVanSound: "o",
    soundHintEn: "open round “aw”",
    kind: "vowel",
  },
  ô: {
    letterNameVi: "ô",
    letterNameEn: "ô",
    danhVanSound: "ô",
    soundHintEn: "closed “oh”",
    kind: "vowel",
  },
  ơ: {
    letterNameVi: "ơ",
    letterNameEn: "ơ",
    danhVanSound: "ơ",
    soundHintEn: "open uh with flat lips",
    kind: "vowel",
  },
  p: {
    letterNameVi: "pê",
    letterNameEn: "pê",
    danhVanSound: "pờ",
    soundHintEn: "p as in pin (loan/context)",
    kind: "consonant",
  },
  q: {
    letterNameVi: "quy",
    letterNameEn: "quy (with u → qu)",
    danhVanSound: "quờ",
    soundHintEn: "q joins u as qu — quờ + a → qua",
    kind: "consonant",
  },
  r: {
    letterNameVi: "e-rờ",
    letterNameEn: "e-rờ (Southern)",
    danhVanSound: "rờ",
    soundHintEn: "Southern r — soft, not forced Northern trill",
    kind: "consonant",
  },
  s: {
    letterNameVi: "ét-sì",
    letterNameEn: "ét-sì",
    danhVanSound: "sờ",
    soundHintEn: "s as in sa",
    kind: "consonant",
  },
  t: {
    letterNameVi: "tê",
    letterNameEn: "tê",
    danhVanSound: "tờ",
    soundHintEn: "t as in ta",
    kind: "consonant",
  },
  u: {
    letterNameVi: "u",
    letterNameEn: "u",
    danhVanSound: "u",
    soundHintEn: "close round “oo”",
    kind: "vowel",
  },
  ư: {
    letterNameVi: "ư",
    letterNameEn: "ư",
    danhVanSound: "ư",
    soundHintEn: "spread “eu”",
    kind: "vowel",
  },
  v: {
    letterNameVi: "vê",
    letterNameEn: "vê",
    danhVanSound: "vờ",
    soundHintEn: "v as in va",
    kind: "consonant",
  },
  x: {
    letterNameVi: "ích-xì",
    letterNameEn: "ích-xì",
    danhVanSound: "xờ",
    soundHintEn: "x as in xa (Southern soft s-like)",
    kind: "consonant",
  },
  y: {
    letterNameVi: "i dài",
    letterNameEn: "y (long i)",
    danhVanSound: "y",
    soundHintEn: "same vowel family as i — often in final position",
    kind: "vowel",
  },
};

function toUpperVi(g: string): string {
  return g.toLocaleUpperCase("vi");
}

export const ALPHABET_CHART_LETTERS: AlphabetChartLetter[] = ALPHABET_29_ORDER.map((grapheme) => {
  const meta = LETTER_META[grapheme];
  const letterId = ALPHABET_LETTER_ID_BY_GRAPHEME[grapheme];
  const lesson = letterId ? getLetter(letterId) : undefined;
  return {
    grapheme,
    upper: toUpperVi(grapheme),
    lower: grapheme,
    letterNameVi: meta.letterNameVi,
    letterNameEn: meta.letterNameEn,
    danhVanSound: meta.danhVanSound,
    soundHintEn: lesson?.soundHint ?? meta.soundHintEn,
    letterId,
    nativeAudioPath: alphabetNativePathForGrapheme(grapheme),
    kind: meta.kind,
  };
});

export function getChartLetter(grapheme: string): AlphabetChartLetter | undefined {
  return ALPHABET_CHART_LETTERS.find((l) => l.grapheme === grapheme);
}

/** Contextual digraphs — teach in words, not as members of the 29. */
export const ALPHABET_CONTEXT_DIGRAPHS = [
  "ch",
  "nh",
  "ng",
  "ngh",
  "th",
  "ph",
  "kh",
  "gh",
  "qu",
] as const;
