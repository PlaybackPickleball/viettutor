/** Learner Auto-time stays on the cheap path: tiny model, no Demucs. */

export const MY_KARAOKE_ALIGN_MODEL = "tiny";

export const MY_KARAOKE_ALIGN_PER_VIEWER_PER_DAY = 4;
/** First Auto-time requests that arrive without the viewer cookie. */
export const MY_KARAOKE_ALIGN_UNBOUND_PER_DAY = 16;
export const MY_KARAOKE_ALIGN_GLOBAL_PER_DAY = 24;
export const MY_KARAOKE_ALIGN_DAY_MS = 24 * 60 * 60 * 1000;

export function myKaraokeAlignSettings(): { isolateVocals: false; model: typeof MY_KARAOKE_ALIGN_MODEL } {
  return { isolateVocals: false, model: MY_KARAOKE_ALIGN_MODEL };
}

export function uploadExceedsLimit(contentLength: string | null, maxBytes: number): boolean {
  if (!contentLength) return false;
  const size = Number(contentLength);
  return Number.isFinite(size) && size > maxBytes;
}
