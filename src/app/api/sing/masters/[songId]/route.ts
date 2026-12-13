import { NextResponse } from "next/server";
import { requireSingAdmin } from "@/lib/karaoke/adminAuth";
import { parseSafeSongId } from "@/lib/karaoke/safeId";
import { upsertMasterAudio } from "@/lib/sing/masters.server";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

type Ctx = { params: Promise<{ songId: string }> };

const MAX_BYTES = 12 * 1024 * 1024;

/**
 * Admin-only upsert of a licensed master into Postgres.
 * Keeps audio out of the publish static pack while Production Mode can still stream it.
 */
export async function PUT(request: Request, ctx: Ctx) {
  const identity = await requireSingAdmin(request);
  if (identity instanceof Response) return identity;

  const viewerKey =
    identity.kind === "person" ? `u:${identity.userId}` : `k:${identity.idp.sub}`;
  const limited = await takeRateLimitToken(`sing-master-put:${viewerKey}`, {
    limit: 10,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "retry-after": String(limited.retryAfterSec) } },
    );
  }

  const { songId: raw } = await ctx.params;
  const songId = parseSafeSongId(raw);
  if (!songId) {
    return NextResponse.json({ error: "invalid_song_id" }, { status: 400 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "expected_multipart" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file_required" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "file_size" }, { status: 413 });
  }

  const name = (file.name || `${songId}.mp3`).split(/[/\\]/).pop() ?? `${songId}.mp3`;
  const safeName = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp3|wav|m4a|ogg)$/i.test(name)
    ? name.toLowerCase()
    : `${songId}.mp3`;
  const ext = safeName.split(".").pop()!.toLowerCase();
  const contentType =
    ext === "wav"
      ? "audio/wav"
      : ext === "m4a"
        ? "audio/mp4"
        : ext === "ogg"
          ? "audio/ogg"
          : "audio/mpeg";

  const bytes = Buffer.from(await file.arrayBuffer());
  try {
    await upsertMasterAudio({ songId, filename: safeName, contentType, bytes });
  } catch (e) {
    return NextResponse.json(
      { error: "upsert_failed", message: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    songId,
    filename: safeName,
    byteLength: bytes.length,
  });
}
