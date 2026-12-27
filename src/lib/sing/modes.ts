import type { SingMode } from "./types";

export const SING_MODES: {
  id: SingMode;
  label: string;
  hint: string;
}[] = [
  { id: "listen", label: "Listen", hint: "Follow the words as the song plays." },
  {
    id: "understand",
    label: "Understand",
    hint: "See what each line and word means.",
  },
  { id: "sing", label: "Sing", hint: "Sing along with the words." },
  { id: "speak", label: "Speak", hint: "Say each line without the music." },
  { id: "improve", label: "Improve", hint: "Go over the words you saved." },
];

export function normalizeStoredMode(raw: string | undefined): SingMode | undefined {
  if (!raw) return undefined;
  if (raw === "words") return "understand";
  if (raw === "vocab") return "improve";
  if (
    raw === "listen" ||
    raw === "understand" ||
    raw === "sing" ||
    raw === "speak" ||
    raw === "improve"
  ) {
    return raw;
  }
  return undefined;
}
