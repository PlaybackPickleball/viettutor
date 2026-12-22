import { promises as fs } from "fs";
import { NextResponse } from "next/server";
import { requireSingPlaybackRead } from "@/lib/karaoke/adminAuth";
import { getSong } from "@/lib/sing/catalog";
import {
  audioByteResponse,
  audioSliceResponse,
  audioUnsatisfiableResponse,
  parseByteRange,
} from "@/lib/sing/audioRange";
import { masterByteLength, resolveMasterAudio, resolveMasterSlice } from "@/lib/sing/masters.server";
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
 * Stream licensed masters after Production-mode rights checks.
 * Public visitors may play approved karaoke; admin upload stays identity-gated.
 * Bytes come from Postgres, private-media, or bundled masters under data/sing/bundled-masters —
 * never from a public static URL.
 */
export async function GET(request: Request) {
  const viewer = await requireSingPlaybackRead(request);
  if (viewer instanceof Response) return viewer;

  const limited = await takeRateLimitToken(`sing-stream:${viewer.viewerKey}`, {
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
    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      const size = await masterByteLength(song);
      if (size != null) {
        const parsed = parseByteRange(rangeHeader, size);
        if (parsed === "unsatisfiable") return audioUnsatisfiableResponse(size);
        if (parsed) {
          const slice = await resolveMasterSlice(song, parsed.start, parsed.end);
          if (slice && !("unsatisfiable" in slice)) {
            return audioSliceResponse(slice.bytes, slice.contentType, parsed, slice.size, {
              "X-Ami-Master-Source": slice.source,
            });
          }
        }
      }
    }
    const master = await resolveMasterAudio(song);
    if (master) {
      return audioByteResponse(master.bytes, master.contentType, request, {
        "X-Ami-Master-Source": master.source,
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
      const ext = match.split(".").pop()?.toLowerCase() ?? "mp3";
      const type =
        ext === "wav"
          ? "audio/wav"
          : ext === "m4a"
            ? "audio/mp4"
            : ext === "ogg"
              ? "audio/ogg"
              : "audio/mpeg";
      const stat = await fs.stat(file);
      const parsed = parseByteRange(request.headers.get("range"), stat.size);
      if (parsed === "unsatisfiable") return audioUnsatisfiableResponse(stat.size);
      if (parsed) {
        const handle = await fs.open(file, "r");
        try {
          const length = parsed.end - parsed.start + 1;
          const buf = Buffer.alloc(length);
          const { bytesRead } = await handle.read(buf, 0, length, parsed.start);
          return audioSliceResponse(buf.subarray(0, bytesRead), type, parsed, stat.size);
        } finally {
          await handle.close();
        }
      }
      const buf = await fs.readFile(file);
      return audioByteResponse(buf, type, request);
    }
  } catch {
    // uploads dir may be absent
  }

  return NextResponse.json({ error: "Audio file not found" }, { status: 404 });
}
