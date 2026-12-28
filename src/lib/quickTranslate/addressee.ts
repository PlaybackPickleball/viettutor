/**
 * Who the learner is speaking to. Vietnamese pronouns depend on that choice.
 * Never guess the listener; apply a pronoun only after the learner picks one.
 */

import type { TranslateContext } from "./types";

export const QT_ADDRESSEE_KEY = "ami-lingua.quick-translate-addressee.v1";

export const QT_ADDRESSEE_OPTIONS: ReadonlyArray<{
  id: TranslateContext;
  label: string;
  hint: string;
}> = [
  { id: "neutral", label: "Not specified", hint: "Leave the translation as it is. No pronoun is guessed." },
  { id: "mother", label: "Má (Mom)", hint: "Speaking to Mom: Má, and you say con." },
  { id: "father", label: "Ba (Dad)", hint: "Speaking to Dad: Ba, and you say con." },
  { id: "child", label: "Child", hint: "A parent speaking to a child uses con." },
  { id: "chi", label: "Older woman", hint: "An elder or older woman addressed as chị. You say em." },
  { id: "anh", label: "Older man", hint: "An elder or older man addressed as anh. You say em." },
  { id: "em", label: "Someone younger", hint: "A younger person addressed as em." },
  { id: "friend", label: "Friend", hint: "Casual speech with a friend uses bạn." },
  { id: "polite", label: "Polite / neutral", hint: "Soft, polite wording without guessing who they are." },
];

const CONTEXTS = new Set<string>(QT_ADDRESSEE_OPTIONS.map((option) => option.id));

export function parseTranslateContext(value: unknown): TranslateContext {
  if (typeof value === "string" && CONTEXTS.has(value)) return value as TranslateContext;
  return "neutral";
}

export function loadTranslateAddressee(): TranslateContext {
  if (typeof window === "undefined") return "neutral";
  try {
    return parseTranslateContext(localStorage.getItem(QT_ADDRESSEE_KEY));
  } catch {
    return "neutral";
  }
}

export function saveTranslateAddressee(context: TranslateContext) {
  if (typeof window === "undefined") return;
  localStorage.setItem(QT_ADDRESSEE_KEY, context);
}

const YOU: Partial<Record<TranslateContext, string>> = {
  mother: "Má",
  father: "Ba",
  child: "Con",
  friend: "Bạn",
  chi: "Chị",
  anh: "Anh",
  em: "Em",
  polite: "Bạn",
};

/** Speaker pronoun when the relationship makes it clear. */
const I: Partial<Record<TranslateContext, string>> = {
  mother: "con",
  father: "con",
  chi: "em",
  anh: "em",
  friend: "mình",
};

function englishHasYou(english: string): boolean {
  return /\b(you|your|you're|you've|you'd|you'll)\b/i.test(english);
}

function englishHasI(english: string): boolean {
  return /\b(i|i'm|i've|i'd|i'll|me|my|mine)\b/i.test(english);
}

function replacePronoun(text: string, from: string, to: string): string {
  const pattern = new RegExp(`(^|[^\\p{L}])${from}(?=$|[^\\p{L}])`, "giu");
  return text.replace(pattern, (match, prefix: string) => {
    const original = match.slice(prefix.length);
    const replacement =
      original[0] === original[0]?.toLocaleUpperCase("vi")
        ? to.charAt(0).toLocaleUpperCase("vi") + to.slice(1)
        : to.toLocaleLowerCase("vi");
    return `${prefix}${replacement}`;
  });
}

export type AddresseeAdjustment = {
  text: string;
  changed: boolean;
  note?: string;
};

/**
 * Adjust Google or dictionary Vietnamese when the English line uses you or I.
 * Only bạn and tôi/mình are rewritten, so names and other words stay put.
 */
export function applyAddresseePronouns(
  english: string,
  vietnamese: string,
  context: TranslateContext,
): AddresseeAdjustment {
  if (context === "neutral" || context === "family") {
    return { text: vietnamese, changed: false };
  }

  let next = vietnamese;
  const you = YOU[context];
  if (you && englishHasYou(english)) {
    next = replacePronoun(next, "bạn", you);
  }
  const speaker = I[context];
  if (speaker && englishHasI(english)) {
    next = replacePronoun(next, "tôi", speaker);
    next = replacePronoun(next, "mình", speaker);
  }
  if (context === "polite" && next && !/[ạa]\s*[.!?]?$/i.test(next.trim()) && !/\bạ\b/i.test(next)) {
    next = next.replace(/([.!?])?$/, (end) => ` ạ${end || ""}`).replace(/\s+ạ/, " ạ");
  }

  const option = QT_ADDRESSEE_OPTIONS.find((item) => item.id === context);
  const changed = next !== vietnamese;
  return {
    text: next,
    changed,
    note: changed
      ? option?.hint
      : context === "child"
        ? "Speaking to your child, a parent often says Má or Ba instead of tôi."
        : option?.hint,
  };
}
