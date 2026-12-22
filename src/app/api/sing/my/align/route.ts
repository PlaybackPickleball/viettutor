import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import { beginAlignJob, endAlignJob, MAX_ALIGN_UPLOAD_BYTES } from "@/lib/karaoke/alignGuard";
import { requireSingPlaybackRead } from "@/lib/karaoke/adminAuth";
import {
  MY_KARAOKE_ALIGN_DAY_MS,
  MY_KARAOKE_ALIGN_GLOBAL_PER_DAY,
  MY_KARAOKE_ALIGN_PER_VIEWER_PER_DAY,
  MY_KARAOKE_ALIGN_UNBOUND_PER_DAY,
  myKaraokeAlignSettings,
  uploadExceedsLimit,
} from "@/lib/karaoke/myKaraokeAlignPolicy";
import { resolveMyKaraokeViewer, withMyKaraokeCookie } from "@/lib/myKaraoke/viewer";
import { runForcedAlignmentJob } from "@/lib/karaoke/pipelineServer";
import { parseSafeSongId } from "@/lib/karaoke/safeId";
import { ensureKaraokeDirs, uploadPath } from "@/lib/karaoke/store";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";
import { alignSongToMyKaraokeLines } from "@/lib/myKaraoke/fromAlign";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";
import { isMyKaraokeId } from "@/lib/myKaraoke/types";
import { withLineIds, parsePlainLyrics } from "@/lib/myKaraoke/lyrics";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Learner My Karaoke auto-time. Uses the tiny aligner only, with Demucs off.
 * Temporary audio upload only; not retained as a catalog master. No Deepgram.
 */
export async function POST(req: Request) {
  const playback = await requireSingPlaybackRead(req);
  if (playback instanceof Response) return playback;
  const viewer = await resolveMyKaraokeViewer(req);
  const reply = (body: unknown, init?: { status?: number; headers?: HeadersInit }) =>
    withMyKaraokeCookie(NextResponse.json(body, init), viewer);

  if (uploadExceedsLimit(req.headers.get("content-length"), MAX_ALIGN_UPLOAD_BYTES + 512_000)) {
    return reply({ error: "upload_too_large" }, { status: 413 });
  }

  let audioPath: string | null = null;
  let gateHeld = false;
  try {
    await ensureKaraokeDirs();
    const form = await req.formData();
    const songId = parseSafeSongId(String(form.get("songId") || ""));
    const title = String(form.get("title") || songId || "My Karaoke")
      .trim()
      .slice(0, 200);
    const lyricsViRaw = String(form.get("lyricsVi") || "").slice(0, 200_000);
    const lyricsEnRaw = String(form.get("lyricsEn") || "").slice(0, 200_000);
    const align = myKaraokeAlignSettings();

    if (!songId || !isMyKaraokeId(songId)) {
      return reply({ error: "my_karaoke_songId_required" }, { status: 400 });
    }

    const verifiedLyricsVi = lyricsViRaw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 200);
    if (!verifiedLyricsVi.length) {
      return reply({ error: "lyrics_required" }, { status: 400 });
    }

    const file = form.get("audio");
    if (!file || typeof file === "string" || !("arrayBuffer" in file)) {
      return reply({ error: "audio_required" }, { status: 400 });
    }
    const size = typeof file.size === "number" ? file.size : 0;
    if (size <= 0 || size > MAX_ALIGN_UPLOAD_BYTES) {
      return reply(
        { error: size > MAX_ALIGN_UPLOAD_BYTES ? "upload_too_large" : "audio_required" },
        { status: size > MAX_ALIGN_UPLOAD_BYTES ? 413 : 400 },
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.byteLength > MAX_ALIGN_UPLOAD_BYTES) {
      return reply({ error: "upload_too_large" }, { status: 413 });
    }

    const ext = (file.name?.split(".").pop() || "wav").toLowerCase();
    try {
      audioPath = uploadPath(songId, ext);
    } catch {
      return reply({ error: "unsupported_audio" }, { status: 400 });
    }
    if (viewer.unbound) {
      const unboundDaily = await takeRateLimitToken("my-align:unbound", {
        limit: MY_KARAOKE_ALIGN_UNBOUND_PER_DAY,
        windowMs: MY_KARAOKE_ALIGN_DAY_MS,
      });
      if (!unboundDaily.ok) {
        return reply(
          { error: "align_rate_limited" },
          { status: 429, headers: { "retry-after": String(unboundDaily.retryAfterSec) } },
        );
      }
    }
    const viewerDaily = await takeRateLimitToken(`my-align:${viewer.viewerKey}`, {
      limit: MY_KARAOKE_ALIGN_PER_VIEWER_PER_DAY,
      windowMs: MY_KARAOKE_ALIGN_DAY_MS,
    });
    if (!viewerDaily.ok) {
      return reply(
        { error: "align_rate_limited" },
        { status: 429, headers: { "retry-after": String(viewerDaily.retryAfterSec) } },
      );
    }
    const globalDaily = await takeRateLimitToken("my-align:global", {
      limit: MY_KARAOKE_ALIGN_GLOBAL_PER_DAY,
      windowMs: MY_KARAOKE_ALIGN_DAY_MS,
    });
    if (!globalDaily.ok) {
      return reply(
        { error: "align_rate_limited" },
        { status: 429, headers: { "retry-after": String(globalDaily.retryAfterSec) } },
      );
    }

    const gate = beginAlignJob(`my:${viewer.viewerKey}`);
    if (!gate.ok) {
      return reply({ error: gate.error }, { status: 429 });
    }
    gateHeld = true;

    await fs.writeFile(audioPath, buf);

    const job = await runForcedAlignmentJob({
      songId,
      title: title || songId,
      artist: "My Karaoke",
      audioPath,
      audioUrl: "",
      verifiedLyricsVi,
      isolateVocals: align.isolateVocals,
      model: align.model,
      previous: null,
    });

    if (!job.output) {
      return reply(
        { error: "align_failed", log: job.log?.slice(-2000) },
        { status: 500 },
      );
    }

    const previous: MyKaraokeLine[] = withLineIds(
      parsePlainLyrics(lyricsViRaw, lyricsEnRaw),
    );
    const lines = alignSongToMyKaraokeLines(job.output, previous);
    return reply({
      ok: true,
      jobId: job.id,
      lines,
      durationSec: Math.max(0, (job.output.durationMs || 0) / 1000),
      pipelineVersion: job.output.pipelineVersion,
      demucsUsed: false,
      logTail: job.log?.slice(-1500),
    });
  } catch (e) {
    return reply(
      {
        error: "align_exception",
        message: e instanceof Error ? e.message : String(e),
      },
      { status: 500 },
    );
  } finally {
    if (gateHeld) endAlignJob();
    if (audioPath) {
      await fs.unlink(audioPath).catch(() => undefined);
    }
  }
}
