import { decodeTranslateEntities, type TranslateLang } from "./translateText";

export type GoogleTranslateOk = { ok: true; translation: string };
export type GoogleTranslateFail = {
  ok: false;
  code:
    | "missing_key"
    | "invalid_key"
    | "quota"
    | "timeout"
    | "unavailable"
    | "bad_response";
  retryable: boolean;
};

const GOOGLE_TRANSLATE_URL = "https://translation.googleapis.com/language/translate/v2";
const TIMEOUT_MS = 8_000;

export function googleTranslateConfigured(): boolean {
  return Boolean(process.env.GOOGLE_TRANSLATE_API_KEY?.trim());
}

export async function translateWithGoogle(args: {
  text: string;
  source: TranslateLang;
  target: TranslateLang;
  fetchImpl?: typeof fetch;
}): Promise<GoogleTranslateOk | GoogleTranslateFail> {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY?.trim() ?? "";
  if (!key) {
    return { ok: false, code: "missing_key", retryable: false };
  }

  const fetchImpl = args.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetchImpl(GOOGLE_TRANSLATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-goog-api-key": key,
      },
      body: JSON.stringify({
        q: args.text,
        source: args.source,
        target: args.target,
        format: "text",
        model: "nmt",
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (response.status === 400 || response.status === 401 || response.status === 403) {
      return { ok: false, code: "invalid_key", retryable: false };
    }
    if (response.status === 429) {
      return { ok: false, code: "quota", retryable: true };
    }
    if (!response.ok) {
      return { ok: false, code: "unavailable", retryable: true };
    }

    const payload = (await response.json()) as {
      data?: { translations?: Array<{ translatedText?: unknown }> };
    };
    const raw = payload.data?.translations?.[0]?.translatedText;
    if (typeof raw !== "string" || !raw.trim()) {
      return { ok: false, code: "bad_response", retryable: true };
    }
    return { ok: true, translation: decodeTranslateEntities(raw).trim() };
  } catch (error) {
    const aborted =
      (error instanceof Error && error.name === "AbortError") ||
      (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError");
    if (aborted) return { ok: false, code: "timeout", retryable: true };
    return { ok: false, code: "unavailable", retryable: true };
  } finally {
    clearTimeout(timer);
  }
}
