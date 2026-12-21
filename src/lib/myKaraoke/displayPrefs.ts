const KEY = "ami-lingua.my-karaoke-display.v1";

export type MyKaraokeDisplayPrefs = {
  vietnamese: boolean;
  words: boolean;
  sentence: boolean;
};

export const DEFAULT_DISPLAY_PREFS: MyKaraokeDisplayPrefs = {
  vietnamese: true,
  words: true,
  sentence: true,
};

export function loadDisplayPrefs(): MyKaraokeDisplayPrefs {
  if (typeof window === "undefined") return { ...DEFAULT_DISPLAY_PREFS };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<MyKaraokeDisplayPrefs> | null;
    if (!raw) return { ...DEFAULT_DISPLAY_PREFS };
    return {
      vietnamese: raw.vietnamese !== false,
      words: raw.words !== false,
      sentence: raw.sentence !== false,
    };
  } catch {
    return { ...DEFAULT_DISPLAY_PREFS };
  }
}

export function saveDisplayPrefs(prefs: MyKaraokeDisplayPrefs): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(prefs));
}
