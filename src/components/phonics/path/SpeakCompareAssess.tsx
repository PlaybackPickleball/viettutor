"use client";

import { useEffect, useRef, useState } from "react";
import { pickRecorderMime, watchVoiceActivity } from "@/lib/audioRecord";

type Props = {
  itemId: string;
  expectedText: string;
  onPlayNative?: () => void | Promise<void>;
  /** Called once when the learner has a usable take (compare-only — no STT grade). */
  onPracticed?: () => void;
};

/**
 * Path speak-compare: record → replay. Deepgram transcript match is product-off.
 * No invented pronunciation scores; compare by ear.
 */
export function SpeakCompareAssess({
  expectedText,
  onPlayNative,
  onPracticed,
}: Props) {
  const [recording, setRecording] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [tip, setTip] = useState<string | null>(null);
  const [playingNative, setPlayingNative] = useState(false);
  const practicedRef = useRef(false);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const vadRef = useRef<{ stop: () => void } | null>(null);
  const stoppingRef = useRef(false);
  const mimeRef = useRef("audio/webm");

  useEffect(() => {
    return () => {
      vadRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function markPracticed() {
    if (practicedRef.current) return;
    practicedRef.current = true;
    onPracticed?.();
  }

  async function finishRecording(reason: "silence" | "max" | "no-speech" | "manual") {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    vadRef.current?.stop();
    vadRef.current = null;
    setLevel(0);

    const recorder = mediaRef.current;
    if (!recorder || recorder.state === "inactive") {
      setRecording(false);
      stoppingRef.current = false;
      return;
    }

    try {
      recorder.requestData();
    } catch {
      /* */
    }

    await new Promise<void>((resolve) => {
      recorder.addEventListener("stop", () => resolve(), { once: true });
      try {
        recorder.stop();
      } catch {
        resolve();
      }
    });

    const durationMs = Date.now() - startedAt.current;
    const mime = mimeRef.current;
    const blob = new Blob(chunksRef.current, { type: mime });
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    mediaRef.current = null;
    setRecording(false);
    stoppingRef.current = false;

    if (reason === "no-speech" || blob.size < 800 || durationMs < 280) {
      setError("That take was empty or too quiet — speak, then pause.");
      setTip("No grade for this take — retry when ready, or Skip speaking.");
      return;
    }

    if (blobUrl) URL.revokeObjectURL(blobUrl);
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    setError(null);
    setTip(
      `Replay “${expectedText}” and your take — compare by ear. Transcript match is off; we will not invent a score.`,
    );
    markPracticed();
  }

  async function start() {
    setError(null);
    setTip(null);
    if (recording) return;
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError("Microphone needs HTTPS or localhost.");
      return;
    }
    try {
      chunksRef.current = [];
      stoppingRef.current = false;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      const mime = pickRecorderMime();
      mimeRef.current = mime ?? "audio/webm";
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data?.size) chunksRef.current.push(e.data);
      };
      mediaRef.current = recorder;
      startedAt.current = Date.now();
      recorder.start(120);
      setRecording(true);
      vadRef.current = watchVoiceActivity(
        stream,
        (reason) => void finishRecording(reason),
        (lvl) => setLevel(lvl),
        { silenceMs: 1600, maxMs: 4000, speechThreshold: 0.04 },
      );
    } catch {
      setError("Mic permission denied — allow the mic and try again.");
      setRecording(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          className="teacher-btn-amber py-2 text-sm"
          disabled={recording}
          onClick={() => void start()}
        >
          {recording ? "Listening…" : "Record pronunciation"}
        </button>
        {onPlayNative ? (
          <button
            type="button"
            className="teacher-btn-secondary py-2 text-sm"
            disabled={playingNative}
            onClick={() => {
              setPlayingNative(true);
              void Promise.resolve(onPlayNative()).finally(() => setPlayingNative(false));
            }}
          >
            {playingNative ? "Playing…" : "Play native"}
          </button>
        ) : null}
        {blobUrl ? (
          <button
            type="button"
            className="teacher-btn-secondary py-2 text-sm"
            onClick={() => {
              const a = new Audio(blobUrl);
              void a.play();
            }}
          >
            Play your take
          </button>
        ) : null}
      </div>

      {recording ? (
        <div className="mx-auto h-2 w-full max-w-xs overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-coral transition-[width] duration-75"
            style={{ width: `${Math.max(4, Math.round(level * 100))}%` }}
          />
        </div>
      ) : null}

      {error ? <p className="text-center text-sm text-coral-ink">{error}</p> : null}

      {tip ? (
        <p className="text-sm leading-relaxed text-ink/80" role="status">
          {tip}
        </p>
      ) : (
        <p className="text-xs text-ink/75">
          Record and replay — local compare by ear. No transcript panel and no invented pronunciation
          score.
        </p>
      )}
    </div>
  );
}
