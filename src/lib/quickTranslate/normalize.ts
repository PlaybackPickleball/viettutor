import type { TranslateDirection } from "./types";

/** NFC + trim + collapse spaces. Keeps case for display; use key form for lookup. */
export function normalizeQtText(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function qtLookupKey(raw: string): string {
  return normalizeQtText(raw)
    .toLocaleLowerCase("vi")
    .replace(/[?!.,;:…""''„‟]+$/g, "")
    .replace(/^[¿¡]+/g, "")
    .trim();
}

/** Heuristic: mostly Latin letters without Vietnamese tones → English side. */
export function guessDirection(text: string): TranslateDirection {
  const t = normalizeQtText(text);
  if (!t) return "en_to_vi";
  if (/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(t)) {
    return "vi_to_en";
  }
  // Pure ASCII-ish → EN→VI; mixed defaults to VI→EN if any VI word markers
  if (/^[a-z0-9\s'",.!?-]+$/i.test(t)) return "en_to_vi";
  return "vi_to_en";
}

export function oppositeDirection(d: TranslateDirection): TranslateDirection {
  return d === "en_to_vi" ? "vi_to_en" : "en_to_vi";
}
