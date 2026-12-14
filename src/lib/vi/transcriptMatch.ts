/**
 * Product flag: Deepgram VI transcript match is OFF.
 * Recording, playback, and on-device pitch stay local — no client calls to /api/vi/assess.
 */

/** When false, clients must not call /api/vi/status or /api/vi/assess. */
export const VI_TRANSCRIPT_MATCH_ENABLED = false;

export const VI_TRANSCRIPT_MATCH_OFF_TIP =
  "Transcript match is off — record, replay, and use local pitch tips. We will not invent a score.";
