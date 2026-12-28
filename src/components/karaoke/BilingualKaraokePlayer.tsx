"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { KaraokePlayer, formatKaraokeTime } from "@/components/KaraokePlayer";
import { BilingualKaraokeStage } from "@/components/karaoke/BilingualKaraokeStage";
import { LocalMicRecorder } from "@/components/LocalMicRecorder";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import type { KaraokeMode, KaraokeSong, LyricLine, LyricToken } from "@/lib/karaoke/types";
import { msToSec, secToMs } from "@/lib/karaoke/types";
import {
  adjacentLine,
  findLineAtMs,
  phraseForRewind,
  songHasIntro,
  vocalsStartAudioSec,
} from "@/lib/karaoke/engine";
import { applyKaraokeLineSync, shiftLoop } from "@/lib/karaoke/lyricSync";
import {
  loadCatalogLyricSync,
  NO_LYRIC_SYNC,
  saveCatalogLyricSync,
  type CatalogLyricSync,
} from "@/lib/karaoke/lyricSyncStore";
import { LyricSyncControls } from "@/components/karaoke/LyricSyncControls";
import { AiSayInput } from "@/components/karaoke/AiSayInput";
import { SingSpeakMic } from "@/components/SingSpeakMic";
import { loadPathProgress, pathStatusForWritten } from "@/lib/phonics/learningPath";
import { bumpSingVocab, markSingMode, pushPracticeHistory } from "@/lib/sing/progress";
import { ensureVocabSaved, findVocabByExpression } from "@/lib/vocab/store";

const SPEEDS = [0.75, 1, 1.25] as const;
const MODES: { id: KaraokeMode; label: string; hint: string }[] = [
  {
    id: "learn",
    label: "Learn",
    hint: "Tap a word to hear it and see what it means.",
  },
  {
    id: "sing",
    label: "Sing",
    hint: "Sing along. Tap a word any time to hear it spoken.",
  },
  {
    id: "practice",
    label: "Practice",
    hint: "Hear a word or the whole line, then say it.",
  },
];

type Props = {
  song: KaraokeSong;
  /** Optional seek when returning from Learn-the-Lyrics “Sing this phrase”. */
  initialSeekSec?: number | null;
  seekNonce?: number;
  /** Learner earlier/later controls. Admin preview shows the published timing untouched. */
  learnerSync?: boolean;
};

/**
 * Modular bilingual karaoke engine: HTMLAudio clock + rAF via KaraokePlayer,
 * progressive word fill, Learn / Sing / Practice.
 */
export function BilingualKaraokePlayer({
  song,
  initialSeekSec = null,
  seekNonce: externalSeekNonce = 0,
  learnerSync = true,
}: Props) {
  const [mode, setMode] = useState<KaraokeMode>("learn");
  const [playing, setPlaying] = useState(false);
  const [tSec, setTSec] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [seekTo, setSeekTo] = useState<number | null>(null);
  const [seekNonce, setSeekNonce] = useState(0);

  useEffect(() => {
    if (initialSeekSec == null || externalSeekNonce <= 0) return;
    setSeekTo(initialSeekSec);
    setSeekNonce((n) => n + 1);
    setTSec(initialSeekSec);
    setPlaying(true);
  }, [initialSeekSec, externalSeekNonce]);
  const [loop, setLoop] = useState<{ start: number; end: number } | null>(null);
  const [selected, setSelected] = useState<LyricToken | null>(null);
  const [wordBadge, setWordBadge] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [saySeed, setSaySeed] = useState("");
  const [duckUntil, setDuckUntil] = useState(0);
  const [ttsBusy, setTtsBusy] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const [sync, setSync] = useState<CatalogLyricSync>(NO_LYRIC_SYNC);

  useEffect(() => {
    setSync(learnerSync ? loadCatalogLyricSync(song.id) : NO_LYRIC_SYNC);
  }, [learnerSync, song.id]);

  const playbackSong = useMemo(
    () => ({
      ...applyKaraokeLineSync(song, sync.lineSyncMs),
      globalOffsetMs: (song.globalOffsetMs ?? 0) + sync.adjustMs,
    }),
    [song, sync],
  );

  function saveSync(next: CatalogLyricSync) {
    setSync(saveCatalogLyricSync(song.id, next));
  }

  function nudgeLyrics(deltaMs: number) {
    saveSync({ ...sync, adjustMs: sync.adjustMs + deltaMs });
    setLoop((l) => shiftLoop(l, deltaMs));
  }

  /** Single timing source: audio.currentTime, shifted by the approved offset and the learner's own. */
  const tMs = secToMs(tSec) - (playbackSong.globalOffsetMs ?? 0);
  const durationSec = msToSec(song.durationMs);
  const activeLine = useMemo(() => findLineAtMs(playbackSong.lines, tMs), [playbackSong.lines, tMs]);

  useEffect(() => () => stopSpeaking(), []);

  /** Tap word → meaning panel. Saving is a separate explicit action. */
  useEffect(() => {
    if (!selected) {
      setWordBadge(null);
      setSaveFailed(false);
      return;
    }
    const path = pathStatusForWritten(loadPathProgress(), selected.text);
    const existing = findVocabByExpression(selected.text);
    setSaveFailed(false);
    if (existing) {
      setWordBadge(path.level !== "unseen" ? path.labelEn : "Saved on this device");
      return;
    }
    setWordBadge(path.level !== "unseen" ? path.labelEn : null);
  }, [selected, song.id]);

  function seek(sec: number) {
    setSeekTo(sec);
    setSeekNonce((n) => n + 1);
    setTSec(sec);
  }

  /** Line under the playhead, or nearest phrase when between lines / paused. */
  const practiceLine =
    activeLine ?? phraseForRewind(playbackSong.lines, tMs) ?? playbackSong.lines[0] ?? null;

  async function hearWord(token: LyricToken | string, opts?: { slow?: boolean }) {
    const word = typeof token === "string" ? token.trim() : token.text.trim();
    const id = typeof token === "string" ? null : token.id;
    if (!word) return;
    stopSpeaking();
    setPlaying(false);
    setTtsBusy(true);
    setSaySeed(word);
    if (id) setSpeakingId(id);
    const approxMs = Math.max(1800, word.length * (opts?.slow ? 220 : 150));
    setDuckUntil(Date.now() + approxMs);
    try {
      await speakVietnamese(word, { slow: opts?.slow });
    } catch {
      /* */
    } finally {
      setSpeakingId(null);
      setTtsBusy(false);
    }
  }

  async function onTapToken(token: LyricToken) {
    setSelected(token);
    // Every mode: tap lyric word → AI speaks that word.
    await hearWord(token);
  }

  /** Pause the track and have AI read the whole lyric sentence (not a single word). */
  async function hearFullSentence(line: LyricLine | null | undefined, opts?: { slow?: boolean }) {
    if (!line?.textVi?.trim()) return;
    stopSpeaking();
    setPlaying(false);
    setTtsBusy(true);
    setSelected(null);
    setSpeakingId(null);
    const approxMs = Math.max(2200, line.textVi.length * (opts?.slow ? 180 : 120));
    setDuckUntil(Date.now() + approxMs);
    try {
      await speakVietnamese(line.textVi, { slow: opts?.slow ?? false, rate: opts?.slow ? 0.72 : 0.88 });
    } catch {
      /* */
    } finally {
      setTtsBusy(false);
    }
  }

  function audioSecForLine(line: LyricLine) {
    const offsetSec = msToSec(playbackSong.globalOffsetMs ?? 0);
    return {
      start: Math.max(0, msToSec(line.startMs) + offsetSec),
      end: Math.max(0, msToSec(line.endMs) + offsetSec),
    };
  }

  /** Seek track to a lyric sentence and keep looping it for recite practice. */
  function repeatPhrase(line: LyricLine | null | undefined) {
    if (!line) return;
    stopSpeaking();
    const { start, end } = audioSecForLine(line);
    setLoop({ start, end });
    seek(start);
    setPlaying(true);
  }

  function rewindAndRepeatPhrase() {
    repeatPhrase(phraseForRewind(playbackSong.lines, tMs) ?? practiceLine);
  }

  function repeatPreviousPhrase() {
    const current = phraseForRewind(playbackSong.lines, tMs) ?? practiceLine;
    const prev = adjacentLine(playbackSong.lines, current?.id, -1) ?? current;
    repeatPhrase(prev);
  }

  const vocalsStartSec = vocalsStartAudioSec(playbackSong);
  const hasIntro = songHasIntro(playbackSong);
  const inIntro = hasIntro && vocalsStartSec != null && tSec < vocalsStartSec - 0.35;

  /** Jump past instrumental intro to the first lyric / vocals. */
  function skipIntro() {
    if (vocalsStartSec == null) return;
    stopSpeaking();
    setLoop(null);
    seek(vocalsStartSec);
    setPlaying(true);
  }

  function saveSelected() {
    const line = activeLine ?? practiceLine;
    if (!selected || !line) return;
    try {
      const result = ensureVocabSaved({
        expression: selected.text,
        meaningEn: selected.contextualEnglish || selected.text,
        originalSentence: line.textVi,
        sourceLessonId: `karaoke:${song.id}`,
      });
      if (result.created) bumpSingVocab(song.id);
      setSaveFailed(false);
      setWordBadge("Saved on this device");
    } catch {
      setSaveFailed(true);
      setWordBadge("Couldn’t save. Retry.");
    }
  }

  const audioPlaying = playing && Date.now() > duckUntil;

  return (
    <div className="mt-4">
      <KaraokePlayer
        trackId={song.id}
        audioUrl={song.audioUrl}
        durationSec={durationSec}
        playing={audioPlaying && (mode !== "practice" || Boolean(loop))}
        speed={speed}
        loop={loop}
        muted={ttsBusy}
        seekTo={seekTo}
        seekNonce={seekNonce}
        onTime={setTSec}
        onPlayingChange={setPlaying}
        onPlaybackError={(message) => {
          setPlaybackError(message);
          setPlaying(false);
        }}
      />
      {playbackError ? (
        <div className="mb-3 rounded-2xl bg-soft px-3 py-2.5 text-sm text-ink/75" role="alert">
          <p>{playbackError}</p>
          <button
            type="button"
            className="mt-2 text-coral-ink underline-offset-2 hover:underline"
            onClick={() => {
              setPlaybackError(null);
              setPlaying(true);
            }}
          >
            Retry play
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMode(m.id);
              if (m.id === "practice") setPlaying(false);
              // Map karaoke surfaces onto legacy sing progress stamps.
              const stamp = m.id === "learn" ? "understand" : m.id === "sing" ? "sing" : "speak";
              markSingMode(song.id, stamp);
              pushPracticeHistory({
                songId: song.id,
                songTitle: song.title,
                mode: stamp,
              });
            }}
            className={`rounded-2xl px-2 py-2.5 text-sm font-medium ${
              mode === m.id ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink/75"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink/75">{MODES.find((m) => m.id === mode)?.hint}</p>

      <div className="mt-4">
        <BilingualKaraokeStage
          song={playbackSong}
          currentMs={tMs}
          mode={mode}
          selectedId={selected?.id ?? null}
          speakingId={speakingId}
          onTapToken={(tok) => void onTapToken(tok)}
          onHearPhrase={mode === "practice" ? (line) => void hearFullSentence(line) : undefined}
        />
      </div>

      {mode !== "practice" ? (
        <>
          {inIntro ? (
            <button type="button" className="teacher-btn-primary mt-4 w-full" onClick={skipIntro}>
              Skip intro · jump to song
            </button>
          ) : null}
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              className="circle-btn"
              onClick={repeatPreviousPhrase}
              aria-label="Previous phrase and loop"
              title="Previous phrase"
            >
              ⟲
            </button>
            <button
              type="button"
              className="circle-btn"
              onClick={() => seek(Math.max(0, tSec - 3))}
              aria-label="Back 3 seconds"
            >
              −3s
            </button>
            <button
              type="button"
              className="circle-btn-primary"
              onClick={() => {
                setPlaybackError(null);
                setPlaying((p) => !p);
              }}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? "❚❚" : "▶"}
            </button>
            <button
              type="button"
              className="circle-btn"
              onClick={() => seek(Math.min(durationSec, tSec + 3))}
              aria-label="Forward 3 seconds"
            >
              +3s
            </button>
            <button
              type="button"
              className={`circle-btn ${loop ? "bg-coral-soft font-semibold text-coral-ink" : ""}`}
              onClick={rewindAndRepeatPhrase}
              aria-label="Repeat this phrase with the track"
              title="Repeat phrase"
            >
              ↻
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={durationSec}
            step={0.05}
            value={tSec}
            onChange={(e) => seek(Number(e.target.value))}
            className="mt-4 w-full accent-[var(--coral)]"
            aria-label="Song position"
          />
          <p className="mt-1 text-center text-xs text-ink/75">
            {formatKaraokeTime(tSec)} / {formatKaraokeTime(durationSec)}
          </p>
          {learnerSync ? (
            <LyricSyncControls
              adjustMs={sync.adjustMs}
              currentLine={activeLine?.textVi ?? null}
              lines={song.lines.map((line) => ({
                id: line.id,
                textVi: line.textVi,
                adjustMs: sync.lineSyncMs[line.id] ?? 0,
              }))}
              onNudge={nudgeLyrics}
              onReset={() => nudgeLyrics(-sync.adjustMs)}
              onNudgeLine={(id, deltaMs) =>
                saveSync({
                  ...sync,
                  lineSyncMs: { ...sync.lineSyncMs, [id]: (sync.lineSyncMs[id] ?? 0) + deltaMs },
                })
              }
              onResetLines={() => saveSync({ ...sync, lineSyncMs: {} })}
            />
          ) : null}
          {loop && activeLine ? (
            <p className="mt-2 text-center text-xs text-coral-ink" lang="vi">
              Repeating: {phraseForRewind(playbackSong.lines, tMs)?.textVi ?? activeLine.textVi}
            </p>
          ) : (
            <p className="mt-2 text-center text-xs text-ink/75">
              ↻ repeats this phrase · ⟲ goes to the previous sentence
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                className={`rounded-xl px-3 py-1.5 text-sm ${
                  speed === s ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink/75"
                }`}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
            <button
              type="button"
              className={`rounded-xl px-3 py-1.5 text-sm ${
                loop ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink/75"
              }`}
              onClick={() => (loop ? setLoop(null) : rewindAndRepeatPhrase())}
            >
              {loop ? "Stop repeat" : "Repeat phrase"}
            </button>
            <button
              type="button"
              className="rounded-xl bg-soft px-3 py-1.5 text-sm text-ink/75"
              onClick={repeatPreviousPhrase}
            >
              Last sentence
            </button>
            <button
              type="button"
              className="rounded-xl bg-soft px-3 py-1.5 text-sm text-ink/75"
              onClick={() => {
                setLoop(null);
                seek(0);
                setPlaying(true);
              }}
            >
              Restart
            </button>
            {hasIntro ? (
              <button
                type="button"
                className={`rounded-xl px-3 py-1.5 text-sm ${
                  inIntro ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink/75"
                }`}
                onClick={skipIntro}
              >
                Skip intro
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <section className="ami-card mt-4 px-4 py-4">
          <p className="quiet-label">Practice phrase</p>
          {practiceLine ? (
            <>
              <button
                type="button"
                className="mt-2 w-full rounded-2xl bg-soft/60 px-3 py-3 text-left transition hover:bg-soft"
                onClick={() => void hearFullSentence(practiceLine)}
                aria-label="Hear full sentence with AI"
              >
                <p className="font-display text-2xl text-ink" lang="vi">
                  {practiceLine.textVi}
                </p>
                <p className="mt-1 text-ink/75">{practiceLine.translationEn}</p>
                <p className="mt-2 text-xs text-coral-ink">Tap the line to hear it</p>
              </button>
              <div className="mt-3">
                <AiSayInput
                  seedText={saySeed || selected?.text || ""}
                  suggestions={practiceLine.tokens.map((t) => t.text)}
                  onSpeakingChange={(busy) => {
                    setTtsBusy(busy);
                    if (busy) {
                      setPlaying(false);
                      setDuckUntil(Date.now() + 8000);
                    }
                  }}
                />
              </div>
              <button
                type="button"
                className="teacher-btn-primary mt-3 w-full"
                onClick={() => void hearFullSentence(practiceLine)}
              >
                Hear full sentence (AI)
              </button>
              <button
                type="button"
                className="teacher-btn-secondary mt-2 w-full"
                onClick={() => void hearFullSentence(practiceLine, { slow: true })}
              >
                Hear sentence slowly
              </button>
              {hasIntro ? (
                <button type="button" className="teacher-btn-secondary mt-2 w-full" onClick={skipIntro}>
                  Skip intro · jump to first phrase
                </button>
              ) : null}
              <button
                type="button"
                className="teacher-btn-secondary mt-2 w-full"
                onClick={rewindAndRepeatPhrase}
              >
                {loop ? "Replay this phrase with music" : "Repeat phrase with music"}
              </button>
              <button
                type="button"
                className="teacher-btn-secondary mt-2 w-full"
                onClick={repeatPreviousPhrase}
              >
                Last sentence + loop
              </button>
              {loop ? (
                <button
                  type="button"
                  className="teacher-btn-secondary mt-2 w-full"
                  onClick={() => {
                    stopSpeaking();
                    setLoop(null);
                  }}
                >
                  Stop repeating
                </button>
              ) : null}
              <div className="mt-4">
                <p className="mb-2 text-xs text-ink/75">
                  After you speak, keep your take and Hear teacher — compare by ear (no pitch %).
                </p>
                <SingSpeakMic
                  phrase={practiceLine.textVi}
                  songId={song.id}
                  attemptIndex={0}
                  onPlayTeacher={() => void hearFullSentence(practiceLine)}
                  onScored={() => undefined}
                />
              </div>
              <LocalMicRecorder label="Record your singing (optional)" />
            </>
          ) : (
            <p className="mt-2 text-sm text-ink/75">No lyric sentence available.</p>
          )}
        </section>
      )}

      {mode === "learn" ? (
        <section className="ami-card mt-4 animate-pop px-4 py-4">
          {selected ? (
            <>
              <p className="quiet-label">Vocabulary</p>
              <p className="mt-1 font-display text-3xl text-ink" lang="vi">
                {selected.text}
              </p>
              {wordBadge ? (
                <p className="mt-2 inline-flex rounded-full bg-coral-soft px-2.5 py-0.5 text-xs font-medium text-coral-ink ring-1 ring-coral/40">
                  {wordBadge}
                </p>
              ) : null}
              <p className="mt-1 text-lg text-ink/75">{selected.contextualEnglish}</p>
              <p className="mt-2 text-sm text-ink/75">
                Tone: {selected.toneMetadata.label}
                {selected.toneMetadata.note ? ` — ${selected.toneMetadata.note}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="teacher-btn-secondary py-2 text-sm"
                  onClick={() => void hearWord(selected.text)}
                >
                  Hear again
                </button>
                <button
                  type="button"
                  className="teacher-btn-secondary py-2 text-sm"
                  onClick={() => void hearWord(selected.text, { slow: true })}
                >
                  Hear slowly
                </button>
                <button type="button" className="teacher-btn-amber py-2 text-sm" onClick={saveSelected}>
                  {saveFailed ? "Retry save" : findVocabByExpression(selected.text) ? "Saved" : "Save word"}
                </button>
                {findVocabByExpression(selected.text) ? (
                  <Link href="/vocab" className="teacher-btn-secondary py-2 text-sm">
                    See saved words
                  </Link>
                ) : null}
              </div>
            </>
          ) : (
            <p className="quiet-label">Tap a lyric word, or type below</p>
          )}
          <div className="mt-4">
            <AiSayInput
              seedText={saySeed || selected?.text || ""}
              suggestions={(activeLine ?? practiceLine)?.tokens.map((t) => t.text) ?? []}
              onSpeakingChange={(busy) => {
                setTtsBusy(busy);
                if (busy) {
                  setPlaying(false);
                  setDuckUntil(Date.now() + 8000);
                }
              }}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
