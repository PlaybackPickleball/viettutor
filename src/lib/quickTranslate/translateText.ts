export type TranslateLang = "vi" | "en";

/** NFC, trim, collapse whitespace. Keeps Vietnamese accents, case, and punctuation. */
export function normalizeTranslateText(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/g, " ").trim();
}

export function parseTranslateLang(value: unknown): TranslateLang | null {
  if (value === "vi" || value === "en") return value;
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "vi" || lower === "en") return lower;
  }
  return null;
}

/** Google sometimes returns a few entities even with format=text. Decode text, never HTML. */
export function decodeTranslateEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
