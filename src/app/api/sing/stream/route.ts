import { promises as fs } from "fs";
import { NextResponse } from "next/server";
import { requireSingViewer } from "@/lib/karaoke/adminAuth";
import { getSong } from "@/lib/sing/catalog";
import { resolveMasterAudio } from "@/lib/sing/masters.server";
import { gateSongAsset } from "@/lib/sing/rights";
import { resolveUnderRoot, UPLOAD_DIR } from "@/lib/karaoke/store";
import { parseSafeSongId } from "@/lib/karaoke/safeId";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";

const ASSET_TYPES = ["audio_original", "audio_instrumental"] as const;
type AudioAssetType = (typeof ASSET_TYPES)[number];

function isAudioType(v: string): v is AudioAssetType {
  return (ASSET_TYPES as readonly string[]).includes(v);
}

/**
 * Stream licensed masters after identity + Production-mode rights checks.
 * Bytes come from Postgres / gitignored private-media / optional remote origin —
 * never from a statically servable path in the publish pack.
 */
export async function GET(request: Request) {
  const identity = await requireSingViewer(request);
  if (identity instanceof Response) return identity;

  const viewerKey =
    identity.kind === "person" ? `u:${identity.userId}` : `k:${identity.idp.sub}`;
  const limited = await takeRateLimitToken(`sing-stream:${viewerKey}`, {
    limit: 120,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: {
          "cache-control": "private, no-store",
          "retry-after": String(limited.retryAfterSec),
        },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const songIdRaw = searchParams.get("songId")?.trim() ?? "";
  const typeRaw = searchParams.get("type")?.trim() ?? "audio_original";
  const songId = parseSafeSongId(songIdRaw);
  if (!songId || !isAudioType(typeRaw)) {
    return NextResponse.json({ error: "songId and type required" }, { status: 400 });
  }

  const song = getSong(songId);
  const gate = gateSongAsset(song, typeRaw);
  if (!gate.ok) {
    return NextResponse.json(
      { error: gate.reason, licenseStatus: gate.licenseStatus, denied: true },
      { status: gate.status },
    );
  }

  if (song && typeRaw === "audio_original") {
    const master = await resolveMasterAudio(song);
    if (master) {
      return new NextResponse(new Uint8Array(master.bytes), {
        headers: {
          "Content-Type": master.contentType,
          "Cache-Control": "private, max-age=300",
          "X-Content-Type-Options": "nosniff",
          "X-Ami-Master-Source": master.source,
        },
      });
    }
  }

  // Fallback: admin-uploaded file under data/karaoke/uploads (gitignored)
  try {
    const entries = await fs.readdir(UPLOAD_DIR);
    const match = entries.find((f) => {
      const base = f.split(".")[0];
      return base === songId && /^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp3|wav|m4a|ogg)$/i.test(f);
    });
    if (match) {
      const file = resolveUnderRoot(UPLOAD_DIR, match);
      const buf = await fs.readFile(file);
      const ext = match.split(".").pop()?.toLowerCase() ?? "mp3";
      const type =
        ext === "wav"
          ? "audio/wav"
          : ext === "m4a"
            ? "audio/mp4"
            : ext === "ogg"
              ? "audio/ogg"
              : "audio/mpeg";
      return new NextResponse(buf, {
        headers: {
          "Content-Type": type,
          "Cache-Control": "private, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  } catch {
    // uploads dir may be absent
  }

  return NextResponse.json({ error: "Audio file not found" }, { status: 404 });
}
