"use client";

import { useEffect, useRef } from "react";

export type KaraokeLoop = { start: number; end: number } | null;

type Props = {
  /** Stable id for effect deps (song catalog id) */
  trackId: string;
  audioUrl: string;
  /** Soft ceiling for seeks; 0 = use media duration */
  durationSec: number;
  playing: boolean;
  speed: number;
  loop: KaraokeLoop;
  /** Mute track instantly (e.g. while AI speaks a tapped lyric word). */
  muted?: boolean;
  onTime: (t: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onDuration?: (sec: number) => void;
  onEnded?: () => void;
  /** Fired when media cannot load or play — never leave a silent “playing” UI. */
  onPlaybackError?: (message: string) => void;
  seekTo?: number | null;
  seekNonce?: number;
};

/**
 * Reusable karaoke engine: HTMLAudioElement + rAF visual clock.
 * Audio.currentTime is the source of truth. Works with blob: (Dev Mode) or https.
 */
export function KaraokePlayer({
  trackId,
  audioUrl,
  durationSec,
  playing,
  speed,
  loop,
  muted = false,
  onTime,
  onPlayingChange,
  onDuration,
  onEnded,
  onPlaybackError,
  seekTo,
  seekNonce = 0,
}: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const loopRef = useRef(loop);
  const durationRef = useRef(durationSec);
  const stallTimerRef = useRef<number | null>(null);
  const onPlaybackErrorRef = useRef(onPlaybackError);
  onPlaybackErrorRef.current = onPlaybackError;
  loopRef.current = loop;
  durationRef.current = durationSec;

  useEffect(() => {
    const audio = new Audio();
    // Help browsers pick a decoder when the stream omits a useful extension.
    audio.preload = "auto";
    try {
      audio.setAttribute("playsinline", "true");
    } catch {
      /* */
    }
    const el = audio as HTMLMediaElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    el.preservesPitch = true;
    el.mozPreservesPitch = true;
    el.webkitPreservesPitch = true;
    audio.playbackRate = speed;
    audioRef.current = audio;

    const tick = () => {
      const a = audioRef.current;
      if (!a) return;
      const cur = a.currentTime;
      const lp = loopRef.current;
      if (lp && cur >= lp.end) {
        a.currentTime = lp.start;
      }
      onTime(a.currentTime);
      rafRef.current = requestAnimationFrame(tick);
    };

    const onPlay = () => {
      onPlayingChange(true);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    const onPause = () => {
      onPlayingChange(false);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      if (stallTimerRef.current != null) {
        window.clearTimeout(stallTimerRef.current);
        stallTimerRef.current = null;
      }
      onTime(audio.currentTime);
    };
    const onSeeked = () => onTime(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        onDuration?.(audio.duration);
        durationRef.current = audio.duration;
      }
    };
    const onEnd = () => {
      onPlayingChange(false);
      onEnded?.();
    };
    const onError = () => {
      onPlayingChange(false);
      onPlaybackErrorRef.current?.(
        "Track unavailable right now — retry, or use greeting replay instead.",
      );
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("seeked", onSeeked);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("error", onError);

    audio.src = audioUrl;
    audio.load();

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (stallTimerRef.current != null) window.clearTimeout(stallTimerRef.current);
      audio.pause();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("seeked", onSeeked);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("error", onError);
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioUrl, trackId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted;
    audio.volume = muted ? 0 : 1;
  }, [muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!playing) {
      audio.pause();
      if (stallTimerRef.current != null) {
        window.clearTimeout(stallTimerRef.current);
        stallTimerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const waitForCanPlay = () =>
      new Promise<void>((resolve, reject) => {
        if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
          resolve();
          return;
        }
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onErr = () => {
          cleanup();
          reject(new Error("load"));
        };
        const cleanup = () => {
          audio.removeEventListener("canplay", onReady);
          audio.removeEventListener("error", onErr);
        };
        audio.addEventListener("canplay", onReady, { once: true });
        audio.addEventListener("error", onErr, { once: true });
        // Nudge decode when the element was created before the stream responded.
        if (audio.readyState === 0) audio.load();
      });

    void (async () => {
      try {
        await waitForCanPlay();
        if (cancelled) return;
        await audio.play();
        if (cancelled) return;
        // Stall guard: silent/blocked media can sit at 0:00 while “playing”.
        const startedAt = audio.currentTime;
        stallTimerRef.current = window.setTimeout(() => {
          const a = audioRef.current;
          if (!a || a.paused) return;
          if (a.currentTime <= startedAt + 0.05) {
            a.pause();
            onPlayingChange(false);
            onPlaybackErrorRef.current?.(
              "Playback didn’t advance — retry, or hide this bonus and use greeting replay.",
            );
          }
        }, 2200);
      } catch (err) {
        if (cancelled) return;
        onPlayingChange(false);
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError") {
          onPlaybackErrorRef.current?.("Tap Play again — the browser blocked autoplay.");
        } else {
          onPlaybackErrorRef.current?.(
            "Track unavailable right now — retry, or use greeting replay instead.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [playing, onPlayingChange, audioUrl, trackId]);

  useEffect(() => {
    if (seekTo == null || Number.isNaN(seekTo)) return;
    const audio = audioRef.current;
    if (!audio) return;
    const max = durationRef.current || audio.duration || 0;
    audio.currentTime = Math.max(0, max > 0 ? Math.min(max, seekTo) : seekTo);
    onTime(audio.currentTime);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seekTo, seekNonce, trackId]);

  return null;
}

export function formatKaraokeTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}
