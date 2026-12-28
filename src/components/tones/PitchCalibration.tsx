"use client";

import { useRef, useState } from "react";
import { LessonAction } from "@/components/lesson/LessonAction";
import { ListenControls } from "@/components/ListenControls";
import { TonePitchGraph } from "@/components/tones/TonePitchGraph";
import { extractPitchContour, medianBaseline, setToneBaselinePitch } from "@/lib/tones";

type Props = {
  baselineHz: number | null;
  onDone: (hz: number | null) => void;
  onSkip: () => void;
};

/** Chapter 2 — understand natural pitch + optional calibration. */
export function PitchCalibration({ baselineHz, onDone, onSkip }: Props) {
  const [takes, setTakes] = useState<number[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function recordOnce() {
    setStatus(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        try {
          const buf = await blob.arrayBuffer();
          const ctx = new AudioContext();
          const decoded = await ctx.decodeAudioData(buf.slice(0));
          const channel = decoded.getChannelData(0);
          const contour = extractPitchContour(channel, decoded.sampleRate);
          await ctx.close();
          if (contour.voicedRatio < 0.15 || contour.baselineHz == null) {
            setStatus("We couldn’t hear that clearly. Try again somewhere quiet.");
            return;
          }
          setTakes((prev) => [...prev, contour.baselineHz!].slice(-3));
          setStatus("Got it.");
        } catch {
          setStatus("We couldn’t read that recording. Please try again.");
        }
      };
      setRecording(true);
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 1600);
    } catch {
      setStatus("The microphone isn’t available. You can skip this.");
      setRecording(false);
    }
  }

  const estimate = medianBaseline(takes);

  function saveAndContinue() {
    const hz = estimate ?? baselineHz;
    if (hz != null) setToneBaselinePitch(hz);
    onDone(hz);
  }

  return (
    <>
      <div className="space-y-4">
        <p className="text-ink/80">
          Everyone’s voice is different. You don’t need to match the teacher’s pitch. Tones are about how your
          voice moves up or down from where you normally speak.
        </p>

        <TonePitchGraph
          showNaturalPitch
          naturalLabel="Your natural speaking pitch"
          curves={[
            { path: "M 12 50 H 40", color: "#2a9d8f", label: "Speaker A · ma" },
            { path: "M 44 42 H 68", color: "#ea5a48", label: "Speaker B · ma" },
            { path: "M 72 58 H 92", color: "#457b9d", label: "Speaker C · ma" },
          ]}
        />
        <p className="text-sm text-ink/75">
          Three people saying “ma” in a level tone. Each voice sits at a different height, and all three are
          right.
        </p>

        <div className="ami-card space-y-3 px-4 py-4">
          <p className="quiet-label">Hear the level tone: ma</p>
          <ListenControls text="ma" />
        </div>

        <section className="ami-card space-y-3 px-4 py-4">
          <p className="quiet-label">Record your natural voice (optional)</p>
          <p className="text-sm text-ink/75">
            Say “ma” three times in your normal voice. Later pitch pictures will start from your own voice.
          </p>
          <p className="text-sm font-semibold text-ink">{takes.length} of 3 recorded</p>
          <button
            type="button"
            className="teacher-btn-secondary w-full"
            disabled={recording || takes.length >= 3}
            onClick={() => void recordOnce()}
          >
            {recording ? "Listening…" : takes.length >= 3 ? "All three recorded" : "Record “ma”"}
          </button>
          {status ? <p className="text-sm text-ink/75">{status}</p> : null}
        </section>
      </div>
      <LessonAction>
        {takes.length > 0 ? (
          <button type="button" className="teacher-btn-primary w-full" onClick={saveAndContinue}>
            Continue
          </button>
        ) : (
          <button type="button" className="teacher-btn-primary w-full" onClick={onSkip}>
            Continue without recording
          </button>
        )}
      </LessonAction>
    </>
  );
}
