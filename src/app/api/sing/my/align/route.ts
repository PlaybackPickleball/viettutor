import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import {
  beginLearnerAlignJob,
  endLearnerAlignJob,
  MAX_ALIGN_UPLOAD_BYTES,
} from "@/lib/karaoke/alignGuard";
import { requireSingPlaybackRead } from "@/lib/karaoke/adminAuth";
import { runForcedAlignmentJob } from "@/lib/karaoke/pipelineServer";
import { parseSafeSongId } from "@/lib/karaoke/safeId";
import { parseWhisperModel } from "@/lib/karaoke/whisperModels";
import {
  newViewerId,
  optionalTranslateIdentity,
  readCookie,
  TRANSLATE_VIEWER_COOKIE,
  translateViewerKey,
  viewerCookieHeader,
} from "@/lib/quickTranslate/viewer";
import { takeRateLimitToken } from "@/lib/services/simpleRateLimit";
import { ensureKaraokeDirs, uploadPath } from "@/lib/karaoke/store";
import { alignSongToMyKaraokeLines } from "@/lib/myKaraoke/fromAlign";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";
import { isMyKaraokeId } from "@/lib/myKaraoke/types";
import { withLineIds, parsePlainLyrics } from "@/lib/myKaraoke/lyrics";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Learner My Karaoke auto-time — same Demucs + stable-whisper path as catalog admin align.
 * Temporary audio upload only; not retained as a catalog master. No Deepgram.
 */
export async function POST(req: Request) {
  const viewer = await requireSingPlaybackRead(req);
  if (viewer instanceof Response) return viewer;

  const identity = await optionalTranslateIdentity(req);
  const existingCookie = readCookie(req, TRANSLATE_VIEWER_COOKIE);
  const issuedCookie = existingCookie ? null : newViewerId();
  const viewerKey = translateViewerKey(req, identity, existingCookie ?? issuedCookie);
  const reply = (body: unknown, status = 200) => {
    const response = NextResponse.json(body, { status });
    if (!existingCookie && issuedCookie) {
      response.headers.append("set-cookie", viewerCookieHeader(issuedCookie));
    }
    return response;
  };

  const hourly = await takeRateLimitToken(`my-align:${viewerKey}`, {
    limit: 4,
    windowMs: 60 * 60_000,
  });
  if (!hourly.ok) {
    return reply({ error: "align_rate_limited" }, 429);
  }
  const globalHourly = await takeRateLimitToken("my-align:global", {
    limit: 20,
    windowMs: 60 * 60_000,
  });
  if (!globalHourly.ok) {
    return reply({ error: "align_busy" }, 429);
  }

  const gate = beginLearnerAlignJob(`my:${viewerKey}`);
  if (!gate.ok) {
    return reply({ error: gate.error }, 429);
  }

  let audioPath: string | null = null;
  try {
    await ensureKaraokeDirs();
    const form = await req.formData();
    const songId = parseSafeSongId(String(form.get("songId") || ""));
    const title = String(form.get("title") || songId || "My Karaoke")
      .trim()
      .slice(0, 200);
    const lyricsViRaw = String(form.get("lyricsVi") || "").slice(0, 200_000);
    const lyricsEnRaw = String(form.get("lyricsEn") || "").slice(0, 200_000);
    const isolateVocals = String(form.get("isolateVocals") ?? "0") === "1";
    const model = parseWhisperModel(String(form.get("model") || "tiny"), "tiny");
    if (!model) {
      return reply({ error: "unsupported_model" }, 400);
    }

    if (!songId || !isMyKaraokeId(songId)) {
      return reply({ error: "my_karaoke_songId_required" }, 400);
    }

    const verifiedLyricsVi = lyricsViRaw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 200);
    if (!verifiedLyricsVi.length) {
      return reply({ error: "lyrics_required" }, 400);
    }

    const file = form.get("audio");
    if (!file || typeof file === "string" || !("arrayBuffer" in file)) {
      return reply({ error: "audio_required" }, 400);
    }
    const size = typeof file.size === "number" ? file.size : 0;
    if (size <= 0 || size > MAX_ALIGN_UPLOAD_BYTES) {
      return reply(
        { error: size > MAX_ALIGN_UPLOAD_BYTES ? "upload_too_large" : "audio_required" },
        size > MAX_ALIGN_UPLOAD_BYTES ? 413 : 400,
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.byteLength > MAX_ALIGN_UPLOAD_BYTES) {
      return reply({ error: "upload_too_large" }, 413);
    }

    const ext = (file.name?.split(".").pop() || "wav").toLowerCase();
    try {
      audioPath = uploadPath(songId, ext);
    } catch {
      return reply({ error: "unsupported_audio" }, 400);
    }
    await fs.writeFile(audioPath, buf);

    const job = await runForcedAlignmentJob({
      songId,
      title: title || songId,
      artist: "My Karaoke",
      audioPath,
      audioUrl: "",
      verifiedLyricsVi,
      isolateVocals,
      model,
      previous: null,
    });

    if (!job.output) {
      return reply({ error: "align_failed" }, 500);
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
      demucsUsed: isolateVocals,
    });
  } catch {
    return reply({ error: "align_exception" }, 500);
  } finally {
    endLearnerAlignJob();
    if (audioPath) {
      await fs.unlink(audioPath).catch(() => undefined);
    }
  }
}
