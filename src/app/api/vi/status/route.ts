import { NextResponse } from "next/server";
import { VI_TRANSCRIPT_MATCH_ENABLED } from "@/lib/vi/transcriptMatch";

export const runtime = "nodejs";

/**
 * Booleans only. Never returns key material.
 * Transcript match is product-off — pronunciation stays false so clients skip Deepgram.
 */
export async function GET() {
  return NextResponse.json(
    {
      pronunciation: VI_TRANSCRIPT_MATCH_ENABLED,
      provider: VI_TRANSCRIPT_MATCH_ENABLED ? "deepgram" : "none",
      mode: VI_TRANSCRIPT_MATCH_ENABLED ? "transcription_match" : "disabled",
      locale: "vi",
      dialectDefault: "southern",
      /** Numerical pronunciation / tone scores are not claimed. */
      scoringAvailable: false,
      toneScoringValidated: false,
      authRequired: false,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
