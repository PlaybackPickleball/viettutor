export type TranslateHistoryItem = {
  id: string;
  original: string;
  translation: string;
  source: "vi" | "en";
  target: "vi" | "en";
  at: string;
};

const HISTORY_KEY = "ami-lingua.quick-translate-history.v1";
export const TRANSLATE_HISTORY_LIMIT = 20;

export function loadTranslateHistory(): TranslateHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]") as TranslateHistoryItem[];
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (item) =>
        item &&
        typeof item.original === "string" &&
        typeof item.translation === "string" &&
        (item.source === "vi" || item.source === "en") &&
        (item.target === "vi" || item.target === "en"),
    );
  } catch {
    return [];
  }
}

export function saveTranslateHistoryItem(
  item: Omit<TranslateHistoryItem, "id" | "at">,
): TranslateHistoryItem[] {
  const next: TranslateHistoryItem = {
    ...item,
    id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
  };
  const prev = loadTranslateHistory().filter(
    (row) =>
      !(
        row.original === next.original &&
        row.translation === next.translation &&
        row.source === next.source &&
        row.target === next.target
      ),
  );
  const list = [next, ...prev].slice(0, TRANSLATE_HISTORY_LIMIT);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  return list;
}

export function deleteTranslateHistoryItem(id: string): TranslateHistoryItem[] {
  const list = loadTranslateHistory().filter((item) => item.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  return list;
}

export function clearTranslateHistory(): TranslateHistoryItem[] {
  localStorage.setItem(HISTORY_KEY, "[]");
  return [];
}
