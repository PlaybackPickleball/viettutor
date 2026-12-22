/** Whisper checkpoints the aligner may load. Names only — never a file path. */

export const WHISPER_MODELS = [
  "tiny",
  "base",
  "small",
  "medium",
  "large",
  "large-v2",
  "large-v3",
  "turbo",
] as const;

export type WhisperModel = (typeof WHISPER_MODELS)[number];

const ALLOWED = new Set<string>(WHISPER_MODELS);

export function parseWhisperModel(raw: string, fallback: WhisperModel): WhisperModel | null {
  const name = raw.trim() || fallback;
  if (!ALLOWED.has(name)) return null;
  return name as WhisperModel;
}
