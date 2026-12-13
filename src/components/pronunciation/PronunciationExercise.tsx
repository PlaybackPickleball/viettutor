"use client";

import { useEffect, useRef, useState } from "react";
import { ListenControls } from "@/components/ListenControls";
import { TonePitchGraph } from "@/components/tones/TonePitchGraph";
import { pickRecorderMime, watchVoiceActivity } from "@/lib/audioRecord";
import {
  HEURISTIC_ASSESSMENT_LABEL,
  MOCK_ASSESSMENT_LABEL,
  type CoachToneAssessment,
} from "@/lib/pronunciation/coachTypes";
import {
  fusePitchAndTranscript,
  transcriptMatchLabel,
} from "@/lib/pronunciation/coachFusion";
import {
  assessToneHeuristic,
  mockToneAssessment,
  templateSvgPath,
} from "@/lib/pronunciation/pitchCompare";
import { assessVietnamesePronunciation } from "@/lib/vi/assessClient";
import {
  recordPronunciationAttempt,
} from "@/lib/vi/assessmentProgress";
import type { ToneDialect, ToneId } from "@/lib/tones/types";
import { getToneCard } from "@/lib/tones/catalog";

export type CoachScreen = "listen" | "record" | "results";

type Props = {
  toneId: ToneId;
  dialect: ToneDialect;
  baselineHz?: number | null;
  /** Target utterance for ListenControls + Deepgram expected text. */
  utterance?: string;
  /** Display syllable (hand font). */
  written?: string;
  /** When true, Results can show mock overlay before a real take. */
  allowMockPreview?: boolean;
  /**
   * Phase 3: after local pitch, optionally call POST /api/vi/assess for transcript match.
   * Match / No match shown separately — never blended into %.
   */
  enableTranscriptMatch?: boolean;
  /** Progress item id when recording Deepgram attempts. */
  itemId?: string;
  onCompleted?: (assessment: CoachToneAssessment) => void;
};

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const frac = Math.floor((ms % 1000) / 100);
  return `${s}.${frac}s`;
}

/**
 * Reusable ÁMi Lingua pronunciation coach: Listen → Record → Results.
 * Phase 1–2 UI + local pitch; Phase 3 optional Deepgram transcript match (null scores).
 */
export function PronunciationExercise({
  toneId,
  dialect,
  baselineHz = null,
  utterance,
  written,
  allowMockPreview = false,
  enableTranscriptMatch = false,
  itemId,
  onCompleted,
}: Props) {
  const card = getToneCard(toneId);
  const display = written ?? card?.written ?? toneId;
  const sayText = utterance ?? card?.utterance ?? display;
  const accent = card?.accentStroke ?? "#e07a4a";

  const [screen, setScreen] = useState<CoachScreen>("listen");
  const [listened, setListened] = useState(false);
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<CoachToneAssessment>(() =>
    mockToneAssessment(toneId),
  );
  const [playKey, setPlayKey] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [checkingTranscript, setCheckingTranscript] = useState(false);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const vadRef = useRef<{ stop: () => void } | null>(null);
  const stoppingRef = useRef(false);
  const mimeRef = useRef("audio/webm");
  const timerRef = useRef<number | null>(null);
  const levelHistory = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      cleanupCapture();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      if (timerRef.current != null) window.clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setAssessment(mockToneAssessment(toneId));
    setScreen("listen");
    setListened(false);
    setError(null);
  }, [toneId, dialect]);

  function cleanupCapture() {
    vadRef.current?.stop();
    vadRef.current = null;
    if (mediaRef.current && mediaRef.current.state !== "inactive") {
      try {
        mediaRef.current.stop();
      } catch {
        /* */
      }
    }
    mediaRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    stoppingRef.current = false;
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  async function finishRecording(reason: "silence" | "max" | "no-speech" | "manual") {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    vadRef.current?.stop();
    vadRef.current = null;
    setLevel(0);
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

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
      setAssessment({
        ...mockToneAssessment(toneId),
        mode: "heuristic",
        label: HEURISTIC_ASSESSMENT_LABEL,
        tip: "Unable to assess reliably — please try again (louder, then pause).",
        verdict: "inconclusive",
        transcript: null,
      });
      setScreen("results");
      return;
    }

    if (blobUrl) URL.revokeObjectURL(blobUrl);
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    setError(null);
    setAnalyzing(true);
    setScreen("results");

    let pitchResult: CoachToneAssessment;
    try {
      const buf = await blob.arrayBuffer();
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(buf.slice(0));
      pitchResult = assessToneHeuristic({
        toneId,
        dialect,
        channel: decoded.getChannelData(0),
        sampleRate: decoded.sampleRate,
        baselineHz,
      });
      await ctx.close();
    } catch {
      pitchResult = {
        ...mockToneAssessment(toneId),
        mode: "heuristic",
        label: HEURISTIC_ASSESSMENT_LABEL,
        tip: "Unable to decode that recording for pitch — replay still works. Try again.",
        verdict: "inconclusive",
        transcript: null,
      };
    } finally {
      setAnalyzing(false);
    }

    let fused = fusePitchAndTranscript(pitchResult, null);
    setAssessment(fused);
    setPlayKey((k) => k + 1);

    if (enableTranscriptMatch) {
      setCheckingTranscript(true);
      try {
        const feedback = await assessVietnamesePronunciation({
          expected: sayText,
          mime,
          audio: blob,
          itemId,
          dialect: dialect === "northern" ? "northern" : "southern",
        });
        fused = fusePitchAndTranscript(pitchResult, feedback);
        setAssessment(fused);
        if (itemId) {
          recordPronunciationAttempt({
            itemId,
            expectedText: sayText,
            dialect: dialect === "northern" ? "northern" : "southern",
            accuracyScore: null,
            overallScore: null,
            toneScore: null,
            match: feedback.match,
            recognizedText: feedback.recognizedText,
            status: feedback.status,
          });
        }
      } finally {
        setCheckingTranscript(false);
      }
    }

    onCompleted?.(fused);
  }

  async function startRecording() {
    setError(null);
    levelHistory.current = [];
    setElapsedMs(0);
    try {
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
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mediaRef.current = recorder;
      startedAt.current = Date.now();
      stoppingRef.current = false;
      recorder.start(100);
      setRecording(true);
      setScreen("record");

      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - startedAt.current);
      }, 100);

      vadRef.current = watchVoiceActivity(
        stream,
        (reason) => {
          void finishRecording(reason);
        },
        (lv) => {
          setLevel(lv);
          levelHistory.current.push(lv);
          if (levelHistory.current.length > 48) levelHistory.current.shift();
        },
        { silenceMs: 1600, maxMs: 4000, leadInMs: 350 },
      );
    } catch {
      setError("Microphone permission needed — or unavailable on this device.");
      setRecording(false);
      setScreen("listen");
    }
  }

  function retry() {
    cleanupCapture();
    setError(null);
    setAssessment(mockToneAssessment(toneId));
    setScreen("record");
    void startRecording();
  }

  const referencePath = assessment.referencePath || templateSvgPath(toneId);
  const showMockBadge =
    assessment.mode === "mock" || (allowMockPreview && !assessment.learnerPath);
  const matchLabel = transcriptMatchLabel(assessment.transcript);
  const curves = [
    {
      path: referencePath,
      color: accent,
      label: "Reference (template)",
    },
    ...(assessment.learnerPath
      ? [
          {
            path: assessment.learnerPath,
            color: "#3d2e24",
            label: "Your voice (measured)",
          },
        ]
      : []),
  ];

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="quiet-label">Pronunciation coach</p>
        <span className="text-[10px] uppercase tracking-wider text-ink/45">
          {screen === "listen" ? "1 · Listen" : screen === "record" ? "2 · Record" : "3 · Results"}
        </span>
      </div>

      <p className="font-hand text-center text-5xl text-ink" lang="vi">
        {display}
      </p>

      {screen === "listen" ? (
        <div className="space-y-3 animate-riseIn">
          <p className="text-center text-sm text-ink/65">
            Listen to the teacher, then record your take. Pitch feedback is heuristic — never a fake
            score.
          </p>
          <ListenControls text={sayText} onListened={() => setListened(true)} />
          <TonePitchGraph
            mode="illustrative"
            curves={[{ path: referencePath, color: accent, label: "Reference" }]}
            playKey={0}
          />
          {allowMockPreview ? (
            <p className="rounded-xl bg-ink/[0.04] px-3 py-2 text-[11px] text-ink/50">
              <span className="font-semibold text-coral">{MOCK_ASSESSMENT_LABEL}</span>
              {" — "}
              illustrative curve only until you record.
            </p>
          ) : null}
          {error ? (
            <p className="rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral" role="alert">
              {error}
            </p>
          ) : listened ? (
            <p className="text-center text-xs text-ink/45" aria-live="polite">
              Mic ready — tap Record when you are set. Skip speaking below if you cannot use a mic.
            </p>
          ) : null}
          <button
            type="button"
            className="teacher-btn-primary w-full"
            disabled={!listened}
            onClick={() => {
              setError(null);
              void startRecording();
            }}
          >
            {listened ? "Record your pronunciation" : "Listen first"}
          </button>
        </div>
      ) : null}

      {screen === "record" ? (
        <div className="space-y-3 animate-riseIn">
          <p className="text-center text-sm text-ink/65">
            Speak once, then pause — recording stops after ~1.6s of silence.
          </p>
          <p className="text-center text-xs font-medium text-coral" aria-live="polite">
            {recording ? "Recording…" : "Starting mic…"}
          </p>
          <div className="flex flex-col items-center gap-3 py-2">
            <div
              className="relative flex h-20 w-20 items-center justify-center"
              aria-live="polite"
            >
              <span
                className="absolute inset-0 rounded-full bg-coral/25 transition-transform"
                style={{ transform: `scale(${1 + level * 0.55})` }}
              />
              <span className="circle-btn-primary relative h-20 w-20 font-display text-sm">
                {recording ? "Listening" : "…"}
              </span>
            </div>
            <p className="font-display text-2xl text-coral tabular-nums">
              {formatMs(elapsedMs)}
            </p>
            {/* Simple level waveform from recent frames */}
            <div
              className="flex h-10 w-full max-w-xs items-end justify-center gap-0.5"
              aria-hidden
            >
              {(levelHistory.current.length
                ? levelHistory.current
                : Array.from({ length: 24 }, () => 0.08)
              ).map((v, i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-coral/70"
                  style={{ height: `${Math.max(8, v * 100)}%` }}
                />
              ))}
            </div>
            <p className="text-xs text-ink/45">Level meter · auto-stop on silence</p>
          </div>
          <button
            type="button"
            className="teacher-btn-secondary w-full"
            disabled={!recording}
            onClick={() => void finishRecording("manual")}
          >
            Finish now
          </button>
        </div>
      ) : null}

      {screen === "results" ? (
        <div className="space-y-3 animate-riseIn">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                showMockBadge || assessment.mode === "mock"
                  ? "bg-amber/20 text-ink/70"
                  : "bg-ink/10 text-ink/60"
              }`}
            >
              {assessment.label}
            </span>
            <span className="quiet-label ml-auto">
              {analyzing
                ? "Analyzing…"
                : assessment.verdict === "plausible"
                  ? "Contour plausible"
                  : assessment.verdict === "unlikely"
                    ? "Contour off-target"
                    : "Inconclusive"}
            </span>
          </div>

          <TonePitchGraph
            playKey={playKey}
            mode={assessment.learnerPath ? "measured" : "illustrative"}
            curves={curves}
          />

          <p className="text-sm leading-relaxed text-ink">{assessment.tip}</p>

          {/* Phase 3: Match / No match — separate from pitch tip; never a % */}
          {enableTranscriptMatch ? (
            <div
              className="rounded-xl bg-ink/[0.04] px-3 py-3"
              role="status"
              aria-label="Transcript match"
            >
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="quiet-label">Transcript</span>
                <span className="rounded-md bg-ink/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-ink/55">
                  {assessment.transcript?.label ?? "Deepgram · not a score"}
                </span>
                {checkingTranscript ? (
                  <span className="ml-auto text-xs text-ink/45">Checking…</span>
                ) : matchLabel ? (
                  <span
                    className={`ml-auto font-display text-lg ${
                      matchLabel === "Match"
                        ? "text-emerald-700"
                        : matchLabel === "No match"
                          ? "text-coral"
                          : "text-ink/50"
                    }`}
                  >
                    {matchLabel}
                  </span>
                ) : null}
              </div>
              {assessment.transcript?.recognizedText || assessment.transcript?.expectedText ? (
                <p className="text-xs text-ink/55">
                  {assessment.transcript.expectedText ? (
                    <>
                      Expected{" "}
                      <span className="font-hand text-base text-ink" lang="vi">
                        {assessment.transcript.expectedText}
                      </span>
                    </>
                  ) : null}
                  {assessment.transcript.recognizedText ? (
                    <>
                      {" · heard "}
                      <span className="font-hand text-base text-ink" lang="vi">
                        {assessment.transcript.recognizedText}
                      </span>
                    </>
                  ) : null}
                </p>
              ) : null}
              {assessment.transcript?.tip ? (
                <p className="mt-1 text-sm text-ink/80">{assessment.transcript.tip}</p>
              ) : !checkingTranscript && !assessment.transcript ? (
                <p className="mt-1 text-xs text-ink/45">
                  Transcription check skipped or unavailable — pitch tip above is separate.
                </p>
              ) : null}
            </div>
          ) : null}

          <p className="text-xs text-ink/45">
            No numerical tone or phonetic score — pitch and transcript stay separate. Tone score:{" "}
            {assessment.toneScore === null ? "null" : assessment.toneScore}. Phonetic:{" "}
            {assessment.phoneticScore === null ? "null" : assessment.phoneticScore}.
          </p>

          {error ? <p className="text-sm text-coral">{error}</p> : null}

          <div className="flex flex-wrap gap-2">
            <ListenControls text={sayText} compact />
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

          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" className="teacher-btn-primary flex-1" onClick={() => retry()}>
              Retry
            </button>
            <button
              type="button"
              className="teacher-btn-secondary flex-1"
              onClick={() => {
                setScreen("listen");
                setListened(false);
              }}
            >
              Listen again
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
