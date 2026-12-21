export type TelexDemo = {
  id: string;
  telex: string;
  result: string;
  label: string;
};

export const TELEX_LETTERS: TelexDemo[] = [
  { id: "aa", telex: "aa", result: "â", label: "aa = â" },
  { id: "aw", telex: "aw", result: "ă", label: "aw = ă" },
  { id: "ee", telex: "ee", result: "ê", label: "ee = ê" },
  { id: "oo", telex: "oo", result: "ô", label: "oo = ô" },
  { id: "ow", telex: "ow", result: "ơ", label: "ow = ơ" },
  { id: "uw", telex: "uw", result: "ư", label: "uw = ư" },
  { id: "dd", telex: "dd", result: "đ", label: "dd = đ" },
];

export const TELEX_TONES = [
  { key: "s", name: "sắc", mark: "´" },
  { key: "f", name: "huyền", mark: "`" },
  { key: "r", name: "hỏi", mark: "̉" },
  { key: "x", name: "ngã", mark: "˜" },
  { key: "j", name: "nặng", mark: "." },
] as const;

export const TELEX_TONE_EXAMPLES: TelexDemo[] = [
  { id: "a", telex: "a", result: "a", label: "a = a" },
  { id: "as", telex: "as", result: "á", label: "as = á" },
  { id: "af", telex: "af", result: "à", label: "af = à" },
  { id: "ar", telex: "ar", result: "ả", label: "ar = ả" },
  { id: "ax", telex: "ax", result: "ã", label: "ax = ã" },
  { id: "aj", telex: "aj", result: "ạ", label: "aj = ạ" },
];

export type TypingExercise = {
  id: string;
  telex: string;
  expected: string;
  meaning?: string;
};

export const TYPING_EXERCISES: TypingExercise[] = [
  { id: "ex1", telex: "aw", expected: "ă" },
  { id: "ex2", telex: "dd", expected: "đ" },
  { id: "ex3", telex: "as", expected: "á" },
  { id: "ex4", telex: "awn", expected: "ăn", meaning: "to eat" },
  { id: "ex5", telex: "chaof", expected: "chào", meaning: "hello" },
  { id: "ex6", telex: "cowm", expected: "cơm", meaning: "cooked rice / meal" },
  { id: "ex7", telex: "tieengs", expected: "tiếng", meaning: "language / sound" },
  { id: "ex8", telex: "Vieetj", expected: "Việt", meaning: "Viet / Vietnamese" },
];

export const TYPING_CHALLENGE: TypingExercise = {
  id: "challenge",
  telex: "Xin chaof",
  expected: "Xin chào",
  meaning: "Hello",
};

export const ONBOARDING_TEST: TypingExercise = {
  id: "onboarding",
  telex: "chaof",
  expected: "chào",
  meaning: "hello",
};

export const IPHONE_STEPS = [
  { title: "Open Settings", highlight: "Settings", detail: "Find the Settings app on your Home Screen." },
  { title: "Tap General", highlight: "General", detail: "Scroll to General in the Settings list." },
  { title: "Tap Keyboard", highlight: "Keyboard", detail: "General opens keyboard options." },
  { title: "Tap Keyboards", highlight: "Keyboards", detail: "This list shows the keyboards you already use." },
  { title: "Tap Add New Keyboard", highlight: "Add New Keyboard…", detail: "Add a keyboard without changing your phone language." },
  { title: "Search for Vietnamese", highlight: "Vietnamese", detail: "Type Vietnamese in the search field, then tap it." },
  { title: "Select Telex and confirm", highlight: "Telex", detail: "Choose Telex, then tap Done." },
] as const;

export const GBOARD_STEPS = [
  { title: "Open any app where you can type", highlight: "Message", detail: "Tap a text field so the keyboard appears." },
  { title: "Tap the keyboard Settings gear", highlight: "Settings", detail: "The gear sits on the Gboard toolbar." },
  { title: "Select Languages", highlight: "Languages", detail: "Languages lists the keyboards Gboard can use." },
  { title: "Select Add keyboard", highlight: "Add keyboard", detail: "Add Vietnamese as an extra typing language." },
  { title: "Search for Vietnamese", highlight: "Vietnamese", detail: "Find Vietnamese in the language list." },
  { title: "Choose Telex", highlight: "Telex", detail: "Pick the Telex layout when Gboard asks for a layout." },
  { title: "Tap Done", highlight: "Done", detail: "Done saves the keyboard. You can keep learning either way." },
] as const;

/** Samsung steps follow Samsung Support: Settings, keyboard languages, then the language key. */
export const SAMSUNG_STEPS = [
  "Open Settings, then tap General management.",
  "Tap Samsung Keyboard settings.",
  "Tap Languages and types, then Manage input languages.",
  "Download Tiếng Việt if it is not already downloaded, then turn Vietnamese on.",
  "Open Languages and types again, tap Vietnamese, and choose Qwerty Telex if that typing method is listed.",
  "While typing, tap the language key (it looks like a globe) to switch to Vietnamese.",
] as const;

export const GBOARD_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.google.android.inputmethod.latin";
