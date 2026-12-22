/**
 * Client helper: temporary upload → tiny forced align. The server ignores Demucs and larger models.
 * Audio stays in IndexedDB; server copies are discarded after the job.
 */

import type { MyKaraokeLine } from "./types";

export type MyKaraokeAlignResult =
  | {
      ok: true;
      lines: MyKaraokeLine[];
      durationSec: number;
      pipelineVersion?: string;
      demucsUsed?: boolean;
      logTail?: string;
    }
  | { ok: false; error: string; detail?: string };

export async function requestMyKaraokeAutoAlign(opts: {
  songId: string;
  title: string;
  audio: Blob;
  audioFileName: string;
  lyricsVi: string[];
  lyricsEn?: string[];
  /** Default false — short learner clips align on the mix (faster; Demucs optional). */
  isolateVocals?: boolean;
  /** Whisper model size; tiny is faster for short clips. */
  model?: string;
}): Promise<MyKaraokeAlignResult> {
  const form = new FormData();
  form.set("songId", opts.songId);
  form.set("title", opts.title);
  form.set("lyricsVi", opts.lyricsVi.join("\n"));
  if (opts.lyricsEn?.length) form.set("lyricsEn", opts.lyricsEn.join("\n"));
  form.set("isolateVocals", opts.isolateVocals ? "1" : "0");
  form.set("model", opts.model ?? "tiny");
  const name = opts.audioFileName || "upload.wav";
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (ext && !["mp3", "wav", "m4a", "ogg"].includes(ext)) {
    return {
      ok: false,
      error: "unsupported_audio",
      detail: "Auto-time needs MP3, WAV, M4A, or OGG. Re-export or use Sync manually.",
    };
  }
  form.set("audio", opts.audio, name);

  let res: Response;
  try {
    res = await fetch("/api/sing/my/align", { method: "POST", body: form });
  } catch {
    return { ok: false, error: "network", detail: "Couldn’t reach the align service." };
  }

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    message?: string;
    lines?: MyKaraokeLine[];
    durationSec?: number;
    pipelineVersion?: string;
    demucsUsed?: boolean;
    logTail?: string;
    log?: string;
  };

  if (!res.ok || !data.ok || !data.lines?.length) {
    return {
      ok: false,
      error: data.error || `http_${res.status}`,
      detail: data.message || data.logTail || data.log || undefined,
    };
  }

  return {
    ok: true,
    lines: data.lines,
    durationSec: data.durationSec ?? 0,
    pipelineVersion: data.pipelineVersion,
    demucsUsed: data.demucsUsed,
    logTail: data.logTail,
  };
}
