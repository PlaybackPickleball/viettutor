"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { formatKaraokeTime, KaraokePlayer } from "@/components/KaraokePlayer";
import { BilingualKaraokeStage } from "@/components/karaoke/BilingualKaraokeStage";
import {
  findFirstChorusIndex,
  findTimedLineAt,
  lineHasWordTiming,
  splitWords,
} from "@/lib/myKaraoke/lyrics";
import { requestMyKaraokeAutoAlign } from "@/lib/myKaraoke/autoAlignClient";
import {
  applyCachedTranslations,
  requestMyKaraokeTranslate,
} from "@/lib/myKaraoke/autoTranslateClient";
import {
  lineHasDisplayEnglish,
  linesNeedingTranslate,
  songHasAnyEnglish,
  songHasMachineEnglish,
  stripIncompleteEnglish,
} from "@/lib/myKaraoke/applyTranslate";
import {
  loadDisplayPrefs,
  saveDisplayPrefs,
  type MyKaraokeDisplayPrefs,
} from "@/lib/myKaraoke/displayPrefs";
import { takeTranslateConsent } from "@/lib/myKaraoke/translateIntent";
import { ensureVocabSaved, findVocabByExpression } from "@/lib/vocab/store";
import { linePhraseGlosses, lyricTokensForLine, phraseTextForGloss } from "@/lib/myKaraoke/glossAlign";
import { myKaraokeToKaraokeSong } from "@/lib/myKaraoke/toKaraokeSong";
import { phraseGlosses } from "@/lib/karaoke/engine";
import type { LyricToken } from "@/lib/karaoke/types";
import { secToMs } from "@/lib/karaoke/types";
import {
  attachMyKaraokeAudio,
  deleteMyKaraokeSong,
  getMyKaraokeSong,
  loadMyKaraokeAudio,
  updateMyKaraokeLines,
  updateMyKaraokeTitle,
  upsertMyKaraokeSong,
} from "@/lib/myKaraoke/store";
import {
  editLineTimestamp,
  markNextLineAt,
  nextUnsyncedIndex,
  undoToSnapshot,
  type SyncSnapshot,
} from "@/lib/myKaraoke/sync";
import type { MyKaraokeLine, MyKaraokeSongMeta } from "@/lib/myKaraoke/types";
import {
  hearMyKaraokeText,
  lookupWordMeaning,
  stopMyKaraokeVoice,
  type MyKaraokeVoiceResult,
} from "@/lib/myKaraoke/voice";
import {
  createLocalObjectUrl,
  revokeLocalObjectUrl,
} from "@/lib/sing/localMedia";

type Mode = "sync" | "sing";

export function MyKaraokePlayerClient({ songId }: { songId: string }) {
  const router = useRouter();
  const [song, setSong] = useState<MyKaraokeSongMeta | null>(null);
  const [mode, setMode] = useState<Mode>("sing");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [seekTo, setSeekTo] = useState<number | null>(null);
  const [seekNonce, setSeekNonce] = useState(0);
  const [loop, setLoop] = useState<{ start: number; end: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [syncIndex, setSyncIndex] = useState(0);
  const [undoStack, setUndoStack] = useState<SyncSnapshot[]>([]);
  const [gateError, setGateError] = useState<string | null>(null);
  const [translateNote, setTranslateNote] = useState<string | null>(null);
  const [translateBusy, setTranslateBusy] = useState(false);
  const [translateFailed, setTranslateFailed] = useState(false);
  const [showTranslateNotice, setShowTranslateNotice] = useState(false);
  const [showEnglish, setShowEnglish] = useState(true);
  const [displayPrefs, setDisplayPrefs] = useState<MyKaraokeDisplayPrefs>({
    vietnamese: true,
    words: true,
    sentence: true,
  });
  const [translateProgress, setTranslateProgress] = useState<string | null>(null);
  const [editingTranslationId, setEditingTranslationId] = useState<string | null>(null);
  const [editingLyricId, setEditingLyricId] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const resumeAfterWord = useRef(false);
  const [autoTranslate, setAutoTranslate] = useState(false);
  const [regenerateNext, setRegenerateNext] = useState(false);
  const [selected, setSelected] = useState<{
    word: string;
    lineId: string;
    meaning: string;
    meaningSource: string;
  } | null>(null);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [speakingTokenId, setSpeakingTokenId] = useState<string | null>(null);
  const [voiceInfo, setVoiceInfo] = useState<MyKaraokeVoiceResult | null>(null);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [alignBusy, setAlignBusy] = useState(false);
  const [alignNote, setAlignNote] = useState<string | null>(null);
  const typingRef = useRef(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const s = getMyKaraokeSong(songId);
    if (!s) {
      router.replace("/sing/my");
      return;
    }
    const cached = applyCachedTranslations(songId, s.lines);
    const cleaned = stripIncompleteEnglish(cached?.ok ? cached.lines : s.lines);
    let nextSong = s;
    const changed = cleaned.some((line, i) => {
      const prev = s.lines[i];
      return (
        !prev ||
        prev.textEn !== line.textEn ||
        prev.translationSource !== line.translationSource ||
        JSON.stringify(prev.phraseGlosses ?? []) !== JSON.stringify(line.phraseGlosses ?? [])
      );
    });
    if (changed) {
      const updated = updateMyKaraokeLines(songId, cleaned);
      if (updated) nextSong = updated;
    } else if (cached?.ok) {
      nextSong = { ...s, lines: cleaned };
    }
    setSong(nextSong);
    setShowEnglish(nextSong.showEnglish !== false);
    setDisplayPrefs(loadDisplayPrefs());
    if (takeTranslateConsent(songId) && linesNeedingTranslate(nextSong.lines).length) {
      setAutoTranslate(true);
    }
    setSyncIndex(nextUnsyncedIndex(nextSong.lines));
    const wantsTiming =
      typeof window !== "undefined" && new URLSearchParams(window.location.search).get("timing") === "1";
    setMode(wantsTiming || !nextSong.hasTiming ? "sync" : "sing");
    setTranslateNote(null);
    setTranslateFailed(false);
    void (async () => {
      const rec = await loadMyKaraokeAudio(songId);
      if (rec) {
        setPlaybackUrl(createLocalObjectUrl(rec));
        setGateError(null);
      } else {
        setGateError(
          "No audio on this device yet — you can still read and tap lyrics. Add a supported file anytime.",
        );
      }
    })();
    return () => {
      stopMyKaraokeVoice();
    };
  }, [songId, router]);

  useEffect(() => {
    return () => {
      revokeLocalObjectUrl(playbackUrl);
    };
  }, [playbackUrl]);

  useEffect(() => {
    if (!autoTranslate || !song || translateBusy) return;
    setAutoTranslate(false);
    void runTranslate();
    // Consent was recorded on the import screen for this song.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTranslate, song]);

  const lines = song?.lines ?? [];
  const activeLine = useMemo(
    () =>
      song?.hasTiming
        ? findTimedLineAt(lines, t + (song.lyricOffsetMs ?? 0) / 1000)
        : null,
    [song?.hasTiming, song?.lyricOffsetMs, lines, t],
  );
  const karaokeDoc = useMemo(() => {
    if (!song || !song.lines.length) return null;
    return myKaraokeToKaraokeSong(song, playbackUrl || "");
  }, [song, playbackUrl]);

  useEffect(() => {
    if (!activeLine?.id) return;
    const el = document.getElementById(`mk-line-${activeLine.id}`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeLine?.id]);

  function persistLines(next: MyKaraokeLine[]) {
    const updated = updateMyKaraokeLines(songId, next);
    if (updated) {
      setSong(updated);
      setSyncIndex(nextUnsyncedIndex(next));
    }
  }

  function pushUndo() {
    setUndoStack((s) => [...s.slice(-29), lines.map((l) => ({ ...l }))]);
  }

  function onNextLine() {
    if (!song) return;
    pushUndo();
    const { lines: next, nextIndex } = markNextLineAt(lines, syncIndex, t);
    persistLines(next);
    setSyncIndex(nextIndex);
  }

  function onUndo() {
    const snap = undoStack[undoStack.length - 1];
    if (!snap) return;
    setUndoStack((s) => s.slice(0, -1));
    persistLines(undoToSnapshot(lines, snap));
  }

  function seek(sec: number) {
    setSeekTo(Math.max(0, sec));
    setSeekNonce((n) => n + 1);
  }

  function replayLine(line: MyKaraokeLine) {
    if (line.start == null) return;
    setLoop(null);
    seek(line.start);
    setPlaying(true);
  }

  function loopLine(line: MyKaraokeLine) {
    if (line.start == null || line.end == null) return;
    setLoop({ start: line.start, end: line.end });
    seek(line.start);
    setPlaying(true);
  }

  function skipToChorus() {
    const idx = findFirstChorusIndex(lines);
    if (idx < 0) return;
    const line = lines[idx]!;
    if (line.start != null) {
      seek(line.start);
      setPlaying(true);
    } else {
      setSyncIndex(idx);
      setMode("sync");
    }
  }

  async function onAutoTime() {
    if (!song || alignBusy) return;
    setAlignNote(null);
    setAlignBusy(true);
    setPlaying(false);
    try {
      const rec = await loadMyKaraokeAudio(songId);
      if (!rec?.blob) {
        setAlignNote("Add audio on this device first, then Auto-time.");
        return;
      }
      const align = await requestMyKaraokeAutoAlign({
        songId: song.id,
        title: song.title,
        audio: rec.blob,
        audioFileName: rec.fileName || "upload.wav",
        lyricsVi: lines.map((l) => l.textVi),
        lyricsEn: lines.map((l) => l.textEn),
        isolateVocals: false,
        model: "tiny",
      });
      if (!align.ok) {
        setAlignNote(
          `Auto-time failed (${align.error}). ${align.detail?.slice(0, 180) || "Try Sync manually."}`,
        );
        return;
      }
      const updated = upsertMyKaraokeSong({
        ...song,
        lines: align.lines,
        hasTiming: true,
        durationSec: align.durationSec || song.durationSec,
      });
      setSong(updated);
      setMode("sing");
      setAlignNote(
        `Timed ${align.lines.length} lines with word clocks (catalog align pipeline${
          align.pipelineVersion ? ` · ${align.pipelineVersion}` : ""
        }).`,
      );
      seek(align.lines[0]?.start ?? 0);
    } finally {
      setAlignBusy(false);
    }
  }

  function meaningForTap(word: string, glossEn?: string) {
    if (glossEn?.trim()) {
      return { meaningEn: glossEn.trim(), source: "line gloss" };
    }
    const local = lookupWordMeaning(word);
    if (local.meaningEn) return local;
    return { meaningEn: "", source: "none" };
  }

  function onTapWord(word: string, line: MyKaraokeLine, glossEn?: string) {
    if (playing) {
      resumeAfterWord.current = true;
      setPlaying(false);
    }
    const meaning = meaningForTap(word, glossEn);
    setSaveNote(null);
    setSelected({
      word,
      lineId: line.id,
      meaning: meaning.meaningEn,
      meaningSource: meaning.source,
    });
    setVoiceInfo(null);
    setSelectedTokenId(
      karaokeDoc?.lines
        .find((l) => l.id === line.id)
        ?.tokens.find((tok) => tok.text === word)?.id ?? null,
    );
  }

  async function hearSelection(text: string, slow = false) {
    setMuted(true);
    const result = await hearMyKaraokeText(text, { slow });
    setVoiceInfo(result);
    setMuted(false);
  }

  async function runTranslate(opts?: { regenerate?: boolean }) {
    if (!song || translateBusy) return;
    setTranslateFailed(false);
    setTranslateBusy(true);
    setTranslateProgress("Preparing your song…");
    setTranslateNote("Preparing your song…");
    try {
      const tr = await requestMyKaraokeTranslate({
        songId,
        lines: getMyKaraokeSong(songId)?.lines ?? lines,
        consent: true,
        regenerate: opts?.regenerate,
        onProgress: (completed, total, phase) => {
          const label =
            phase === "Translating lyrics…"
              ? `Translating lyrics… ${completed} of ${total} lines completed`
              : phase;
          setTranslateProgress(label);
          setTranslateNote(label);
        },
        onBatch: (nextLines) => {
          const updated = updateMyKaraokeLines(songId, nextLines);
          if (updated) setSong(updated);
        },
      });
      if (!tr.ok) {
        if (tr.lines.some((line) => line.textEn || line.phraseGlosses?.length)) {
          persistLines(tr.lines);
        }
        setTranslateFailed(true);
        setTranslateNote(
          tr.detail ||
            "Translation isn’t available right now. Finished lines stay saved — tap Retry.",
        );
        return;
      }
      persistLines(tr.lines);
      const updated = upsertMyKaraokeSong({
        ...(getMyKaraokeSong(songId) ?? song),
        lines: tr.lines,
        showEnglish: true,
      });
      setSong(updated);
      setShowEnglish(true);
      setTranslateNote(tr.fromCache ? "Loaded the saved translation." : "Your song is ready!");
    } finally {
      setTranslateBusy(false);
      setTranslateProgress(null);
    }
  }

  function onTranslateClick() {
    if (!song) return;
    setShowTranslateNotice(true);
  }

  function setPref<K extends keyof MyKaraokeDisplayPrefs>(key: K, value: boolean) {
    const next = { ...displayPrefs, [key]: value };
    setDisplayPrefs(next);
    saveDisplayPrefs(next);
  }

  function removeTranslations() {
    if (!window.confirm("Remove English translations from this song? Lyrics and timing stay.")) {
      return;
    }
    persistLines(
      lines.map((line) => ({
        ...line,
        textEn: line.translationSource === "manual" ? line.textEn : "",
        translationSource: line.translationSource === "manual" ? "manual" : "none",
        phraseGlosses: undefined,
        wordGlosses: undefined,
        wordContexts: undefined,
        phraseMeanings: undefined,
      })),
    );
    setTranslateNote("Translations removed. Original lyrics are unchanged.");
  }

  async function onReplaceAudio(file: File | null) {
    if (!file || !song) return;
    const result = await attachMyKaraokeAudio(song.id, file);
    if ("error" in result) {
      setGateError(result.error);
      return;
    }
    revokeLocalObjectUrl(playbackUrl);
    setPlaybackUrl(createLocalObjectUrl(result.record));
    setSong(result.song);
    setGateError(null);
  }

  async function onDelete() {
    if (!window.confirm("Delete Song clears the local copy of audio, lyrics, and timing.")) {
      return;
    }
    await deleteMyKaraokeSong(songId);
    router.replace("/sing/my");
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (mode !== "sync") return;
      if (e.code !== "Space") return;
      if (typingRef.current) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      onNextLine();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, syncIndex, t, lines]);

  if (!song) {
    return (
      <div className="studio-shell scene-wash px-4 py-10 text-sm text-ink/50">Loading…</div>
    );
  }

  const nextLine = lines[syncIndex] ?? null;

  return (
    <div className="studio-shell scene-wash animate-riseIn pb-28">
      <div className="flex items-start justify-between gap-3">
        <BrandMark />
        <Link href="/sing/my" className="text-sm text-ink/45 underline-offset-2 hover:underline">
          My Karaoke
        </Link>
      </div>

      <p className="quiet-label mt-5">Private · on this device</p>
      <input
        className="mt-1 w-full bg-transparent font-display text-3xl text-ink outline-none"
        lang="vi"
        value={song.title}
        onFocus={() => {
          typingRef.current = true;
        }}
        onBlur={(e) => {
          typingRef.current = false;
          const next = updateMyKaraokeTitle(songId, e.target.value);
          if (next) setSong(next);
        }}
        onChange={(e) => setSong({ ...song, title: e.target.value })}
      />
      <p className="mt-1 text-sm text-ink/50">
        {song.hasTiming
          ? lines.some(lineHasWordTiming)
            ? "Word timing ready — catalog-style progressive fill + glosses"
            : "Line timing ready — words paced evenly across each timed line"
          : "No sync yet — Auto-time with audio, or mark Sync yourself"}
        {song.audioFileName ? ` · ${song.audioFileName}` : ""}
      </p>
      <p className="mt-2 text-xs text-ink/45">
        Spoken practice uses spoken tones, not the song melody. Play the file as provided — no vocal
        removal.
      </p>

      {gateError ? (
        <div className="ami-card mt-4 px-4 py-3 text-sm text-ink/70">
          <p>{gateError}</p>
          <button
            type="button"
            className="teacher-btn-secondary mt-3 w-full"
            onClick={() => audioInputRef.current?.click()}
          >
            Add or replace audio
          </button>
        </div>
      ) : null}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/*,.mp3,.m4a,.wav,.ogg,.aac,.webm"
        className="hidden"
        onChange={(e) => void onReplaceAudio(e.target.files?.[0] ?? null)}
      />

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          className={`flex-1 rounded-2xl px-3 py-2.5 text-sm font-medium ${
            mode === "sync" ? "bg-coral text-white" : "bg-soft text-ink"
          }`}
          onClick={() => setMode("sync")}
        >
          Sync
        </button>
        <button
          type="button"
          className={`flex-1 rounded-2xl px-3 py-2.5 text-sm font-medium ${
            mode === "sing" ? "bg-coral text-white" : "bg-soft text-ink"
          }`}
          onClick={() => setMode("sing")}
        >
          Sing along
        </button>
      </div>

      {playbackUrl ? (
        <KaraokePlayer
          trackId={song.id}
          audioUrl={playbackUrl}
          durationSec={song.durationSec}
          playing={playing}
          speed={1}
          loop={loop}
          muted={muted}
          onTime={setT}
          onPlayingChange={setPlaying}
          onDuration={(sec) => {
            if (sec > 0 && Math.abs(sec - song.durationSec) > 0.5) {
              const next = upsertMyKaraokeSong({ ...song, durationSec: sec });
              setSong(next);
            }
          }}
          onPlaybackError={(msg) => setGateError(msg)}
          seekTo={seekTo}
          seekNonce={seekNonce}
        />
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="teacher-btn-primary flex-1"
          disabled={!playbackUrl}
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          className="teacher-btn-secondary px-3"
          disabled={!playbackUrl}
          onClick={() => seek(Math.max(0, t - 3))}
        >
          −3s
        </button>
        <button
          type="button"
          className="teacher-btn-secondary px-3"
          disabled={!playbackUrl}
          onClick={() => seek(t + 3)}
        >
          +3s
        </button>
        <button
          type="button"
          className="teacher-btn-secondary px-3"
          onClick={skipToChorus}
        >
          Chorus
        </button>
        <button
          type="button"
          className="teacher-btn-secondary px-3"
          disabled={!playbackUrl || alignBusy || !lines.length}
          onClick={() => void onAutoTime()}
        >
          {alignBusy ? "Aligning…" : "Auto-time"}
        </button>
      </div>
      {alignNote ? <p className="mt-2 text-xs text-ink/55">{alignNote}</p> : null}
      <p className="mt-2 text-xs text-ink/45">
        {formatKaraokeTime(t)}
        {song.durationSec ? ` / ${formatKaraokeTime(song.durationSec)}` : ""}
        {loop ? " · looping line" : ""}
      </p>
      {song.hasTiming ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            className="teacher-btn-secondary px-3 py-2 text-sm"
            onClick={() => {
              const next = upsertMyKaraokeSong({
                ...song,
                lyricOffsetMs: (song.lyricOffsetMs ?? 0) + 250,
              });
              setSong(next);
            }}
          >
            Lyrics earlier
          </button>
          <button
            type="button"
            className="teacher-btn-secondary px-3 py-2 text-sm"
            onClick={() => {
              const next = upsertMyKaraokeSong({
                ...song,
                lyricOffsetMs: (song.lyricOffsetMs ?? 0) - 250,
              });
              setSong(next);
            }}
          >
            Lyrics later
          </button>
          <span className="text-xs text-ink/45">
            Timing shift {(song.lyricOffsetMs ?? 0) / 1000}s
          </span>
        </div>
      ) : null}
      {loop ? (
        <button
          type="button"
          className="mt-1 text-xs text-coral underline-offset-2 hover:underline"
          onClick={() => setLoop(null)}
        >
          Clear loop
        </button>
      ) : null}

      {mode === "sync" ? (
        <section className="ami-card mt-5 px-4 py-4">
          <p className="quiet-label">Manual sync</p>
          <p className="mt-1 text-sm text-ink/60">
            Play the song, tap Next Line when you hear it. Spacebar works except while typing. No
            sync still lets you play audio and read/tap lyrics — we don’t fake timing or word-by-word
            highlights.
          </p>
          {nextLine ? (
            <p className="mt-3 rounded-2xl bg-coral/10 px-3 py-3 text-base text-ink" lang="vi">
              Next to mark: <strong>{nextLine.textVi}</strong>
            </p>
          ) : (
            <p className="mt-3 text-sm text-ink/50">All lines have a start mark.</p>
          )}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="teacher-btn-primary flex-1"
              disabled={!playbackUrl || !nextLine}
              onClick={onNextLine}
            >
              Next Line
            </button>
            <button
              type="button"
              className="teacher-btn-secondary flex-1"
              disabled={!undoStack.length}
              onClick={onUndo}
            >
              Undo
            </button>
          </div>
        </section>
      ) : null}

      <section className="mt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="quiet-label">
            {mode === "sing" ? "Sing along · lyrics follow audio" : "Lyrics"}
          </p>
          {!songHasAnyEnglish(lines) ? (
            <button
              type="button"
              className="text-xs text-coral underline-offset-2 hover:underline disabled:opacity-50"
              disabled={translateBusy}
              onClick={onTranslateClick}
            >
              {translateBusy ? "Translating…" : "✨ Translate this song"}
            </button>
          ) : null}
        </div>
        {songHasAnyEnglish(lines) ? (
          <fieldset className="mt-3 flex flex-col gap-1 text-sm text-ink/70">
            <legend className="sr-only">Translation display</legend>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={displayPrefs.vietnamese}
                onChange={(e) => setPref("vietnamese", e.target.checked)}
              />
              Vietnamese lyrics
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={displayPrefs.words}
                onChange={(e) => setPref("words", e.target.checked)}
              />
              Word-by-word translation
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={displayPrefs.sentence}
                onChange={(e) => setPref("sentence", e.target.checked)}
              />
              Full sentence translation
            </label>
          </fieldset>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {linesNeedingTranslate(lines).length && songHasAnyEnglish(lines) ? (
            <button
              type="button"
              className="text-coral underline-offset-2 hover:underline"
              disabled={translateBusy}
              onClick={onTranslateClick}
            >
              Translate missing lines
            </button>
          ) : null}
          {songHasAnyEnglish(lines) ? (
            <>
              <button
                type="button"
                className="text-coral underline-offset-2 hover:underline"
                disabled={translateBusy}
                onClick={() => {
                  const manual = lines.some((line) => line.translationSource === "manual");
                  if (
                    manual &&
                    !window.confirm(
                      "Regenerate machine translations? Manually corrected lines stay unless you edit them.",
                    )
                  ) {
                    return;
                  }
                  if (
                    !manual &&
                    !window.confirm("Regenerate the translation for this song?")
                  ) {
                    return;
                  }
                  setRegenerateNext(true);
                  setShowTranslateNotice(true);
                }}
              >
                Regenerate translation
              </button>
              <button
                type="button"
                className="text-coral underline-offset-2 hover:underline"
                onClick={removeTranslations}
              >
                Remove translation
              </button>
            </>
          ) : null}
        </div>
        <p className="mt-1 text-xs text-ink/45">
          {mode === "sing"
            ? "Same lyric view as catalog karaoke — word fill, gloss under each word or phrase, line translation. Enhanced .lrc word stamps used when present; otherwise words are paced evenly across the timed line (display only)."
            : "Original Vietnamese stays playable. Translate to English when you want glosses and a natural line translation."}
        </p>
        {showTranslateNotice ? (
          <div className="ami-card mt-3 px-3 py-3 text-sm text-ink/70">
            <p className="font-medium text-ink">Would you like to translate this song?</p>
            <p className="mt-2">
              Only your lyrics will be sent for translation. Your music stays on your device.
            </p>
            <div className="mt-2 flex flex-col gap-2">
              <button
                type="button"
                className="teacher-btn-primary w-full py-2 text-sm"
                onClick={() => {
                  setShowTranslateNotice(false);
                  const regenerate = regenerateNext;
                  setRegenerateNext(false);
                  void runTranslate({ regenerate });
                }}
              >
                ✨ Translate to English
              </button>
              <button
                type="button"
                className="teacher-btn-secondary w-full py-2 text-sm"
                onClick={() => {
                  setShowTranslateNotice(false);
                  setRegenerateNext(false);
                }}
              >
                Continue without translation
              </button>
            </div>
          </div>
        ) : null}
        {translateProgress || translateNote ? (
          <p className="mt-2 text-xs text-ink/55">{translateProgress || translateNote}</p>
        ) : null}
        {translateFailed ? (
          <button
            type="button"
            className="mt-2 text-xs text-coral underline-offset-2 hover:underline"
            onClick={() => void runTranslate()}
          >
            Retry
          </button>
        ) : null}

        {karaokeDoc && karaokeDoc.lines.length ? (
          <div className="mt-3">
            <BilingualKaraokeStage
              song={karaokeDoc}
              currentMs={song.hasTiming ? secToMs(t) + (song.lyricOffsetMs ?? 0) : -1}
              mode="learn"
              selectedId={selectedTokenId}
              speakingId={speakingTokenId}
              showEnglish={songHasAnyEnglish(lines)}
              showVietnamese={displayPrefs.vietnamese}
              showWordGlosses={displayPrefs.words && songHasAnyEnglish(lines)}
              showSentenceTranslation={displayPrefs.sentence && songHasAnyEnglish(lines)}
              machineTranslated={songHasMachineEnglish(lines)}
              tapHint="Tap a word or gloss to see the meaning in this line"
              onTapToken={(tok: LyricToken) => {
                const line = lines.find((l) => l.id === tok.lineId);
                const kLine = karaokeDoc.lines.find((l) => l.id === tok.lineId);
                if (!line || !kLine) return;
                const group = phraseGlosses(kLine).find((g) => g.tokenIds.includes(tok.id));
                const tokens = lyricTokensForLine(line);
                const glosses = lineHasDisplayEnglish(line) ? linePhraseGlosses(line) : [];
                const gloss =
                  glosses.find((g) => {
                    const ids = kLine.tokens.slice(g.start, g.end + 1).map((t) => t.id);
                    return ids.includes(tok.id);
                  }) ?? null;
                const word = gloss
                  ? phraseTextForGloss(tokens, gloss)
                  : group
                    ? group.tokenIds
                        .map((id) => kLine.tokens.find((t) => t.id === id)?.text)
                        .filter(Boolean)
                        .join(" ")
                    : tok.text;
                setSelectedTokenId(tok.id);
                onTapWord(word, line, gloss?.textEn || undefined);
              }}
              onHearPhrase={(line) => {
                const mk = lines.find((l) => l.id === line.id);
                if (mk) void hearSelection(mk.textVi);
              }}
            />
            <div className="mt-3 space-y-2">
              {lines.map((line) => (
                <div key={`edit-${line.id}`} className="text-xs text-ink/55">
                  <button
                    type="button"
                    className="text-coral underline-offset-2 hover:underline"
                    onClick={() =>
                      setEditingLyricId(editingLyricId === line.id ? null : line.id)
                    }
                  >
                    Edit lyric
                  </button>
                  {" · "}
                  <button
                    type="button"
                    className="text-coral underline-offset-2 hover:underline"
                    onClick={() =>
                      setEditingTranslationId(
                        editingTranslationId === line.id ? null : line.id,
                      )
                    }
                  >
                    Edit translation
                  </button>
                  {editingLyricId === line.id ? (
                    <input
                      className="ami-card mt-1 w-full px-2 py-1 text-sm"
                      lang="vi"
                      defaultValue={line.textVi}
                      onFocus={() => {
                        typingRef.current = true;
                      }}
                      onBlur={(e) => {
                        typingRef.current = false;
                        const textVi = e.target.value.normalize("NFC").trim();
                        if (!textVi || textVi === line.textVi) return;
                        persistLines(
                          lines.map((row) => (row.id === line.id ? { ...row, textVi } : row)),
                        );
                        setTranslateNote(
                          "That lyric changed. Its translation and neighboring context were cleared.",
                        );
                      }}
                    />
                  ) : null}
                  {editingTranslationId === line.id ? (
                    <input
                      className="ami-card mt-1 w-full px-2 py-1 text-sm"
                      defaultValue={line.textEn}
                      onFocus={() => {
                        typingRef.current = true;
                      }}
                      onBlur={(e) => {
                        typingRef.current = false;
                        const textEn = e.target.value.trim();
                        persistLines(
                          lines.map((row) =>
                            row.id === line.id
                              ? {
                                  ...row,
                                  textEn,
                                  translationSource: textEn ? "manual" : "none",
                                }
                              : row,
                          ),
                        );
                      }}
                    />
                  ) : null}
                </div>
              ))}
            </div>
            {activeLine && activeLine.start != null ? (
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <button
                  type="button"
                  className="teacher-btn-secondary px-3 py-2 text-sm"
                  onClick={() => replayLine(activeLine)}
                >
                  Replay line
                </button>
                <button
                  type="button"
                  className="teacher-btn-secondary px-3 py-2 text-sm"
                  onClick={() => loopLine(activeLine)}
                >
                  Loop line
                </button>
                <button
                  type="button"
                  className="teacher-btn-secondary px-3 py-2 text-sm"
                  onClick={() => void hearSelection(activeLine.textVi)}
                >
                  Hear line
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {lines.map((line, i) => {
              const isActive = activeLine?.id === line.id;
              const isNext = mode === "sync" && i === syncIndex;
              return (
                <li
                  key={line.id}
                  id={`mk-line-${line.id}`}
                  className={`rounded-2xl px-3 py-3 transition ${
                    isActive
                      ? "bg-coral/15 ring-1 ring-coral/35"
                      : isNext
                        ? "bg-soft ring-1 ring-coral/20"
                        : "bg-soft/60"
                  }`}
                >
                  <div className="flex flex-wrap gap-x-1.5 gap-y-1" lang="vi">
                    {splitWords(line.textVi).map((w, wi) => (
                      <button
                        key={`${line.id}-${wi}`}
                        type="button"
                        className={`rounded-md px-0.5 text-left text-lg leading-snug ${
                          isActive ? "font-semibold text-ink" : "text-ink/85"
                        }`}
                        onClick={() => onTapWord(w, line)}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                  {displayPrefs.sentence && line.textEn ? (
                    <p className="mt-1 text-sm text-ink/55">
                      {line.textEn}
                      {line.translationSource === "machine" ? (
                        <span className="ml-1 text-[10px] uppercase tracking-wide text-ink/35">
                          Machine translated
                        </span>
                      ) : null}
                    </p>
                  ) : !line.textEn ? (
                    <input
                      className="mt-1 w-full bg-transparent text-sm text-ink/55 outline-none placeholder:text-ink/30"
                      placeholder="Add English…"
                      defaultValue=""
                      onFocus={() => {
                        typingRef.current = true;
                      }}
                      onBlur={(e) => {
                        typingRef.current = false;
                        const textEn = e.target.value.trim();
                        if (!textEn && !line.textEn) return;
                        persistLines(
                          lines.map((l) =>
                            l.id === line.id
                              ? { ...l, textEn, translationSource: textEn ? "manual" : "none" }
                              : l,
                          ),
                        );
                      }}
                    />
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink/40">
                    <span>
                      {line.start != null
                        ? `${formatKaraokeTime(line.start)}–${formatKaraokeTime(line.end ?? line.start)}`
                        : "untimed"}
                    </span>
                    <button
                      type="button"
                      className="text-coral underline-offset-2 hover:underline"
                      onClick={() =>
                        setEditingLineId(editingLineId === line.id ? null : line.id)
                      }
                    >
                      Edit time
                    </button>
                    {line.start != null ? (
                      <>
                        <button
                          type="button"
                          className="text-coral underline-offset-2 hover:underline"
                          onClick={() => replayLine(line)}
                        >
                          Replay line
                        </button>
                        <button
                          type="button"
                          className="text-coral underline-offset-2 hover:underline"
                          onClick={() => loopLine(line)}
                        >
                          Loop line
                        </button>
                        <button
                          type="button"
                          className="text-coral underline-offset-2 hover:underline"
                          onClick={() => void hearSelection(line.textVi)}
                        >
                          Hear line
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="text-coral underline-offset-2 hover:underline"
                        onClick={() => void hearSelection(line.textVi)}
                      >
                        Hear line
                      </button>
                    )}
                  </div>
                  {editingLineId === line.id ? (
                    <div className="mt-2 flex gap-2">
                      <label className="flex-1 text-[11px] text-ink/45">
                        Start
                        <input
                          type="number"
                          step="0.1"
                          className="ami-card mt-1 w-full px-2 py-1 text-sm"
                          defaultValue={line.start ?? ""}
                          onFocus={() => {
                            typingRef.current = true;
                          }}
                          onBlur={(e) => {
                            typingRef.current = false;
                            const v = e.target.value === "" ? null : Number(e.target.value);
                            pushUndo();
                            persistLines(
                              editLineTimestamp(lines, line.id, {
                                start: v != null && Number.isFinite(v) ? v : null,
                              }),
                            );
                          }}
                        />
                      </label>
                      <label className="flex-1 text-[11px] text-ink/45">
                        End
                        <input
                          type="number"
                          step="0.1"
                          className="ami-card mt-1 w-full px-2 py-1 text-sm"
                          defaultValue={line.end ?? ""}
                          onFocus={() => {
                            typingRef.current = true;
                          }}
                          onBlur={(e) => {
                            typingRef.current = false;
                            const v = e.target.value === "" ? null : Number(e.target.value);
                            pushUndo();
                            persistLines(
                              editLineTimestamp(lines, line.id, {
                                end: v != null && Number.isFinite(v) ? v : null,
                              }),
                            );
                          }}
                        />
                      </label>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selected ? (
        <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-4">
          <div className="ami-card border border-coral/20 px-4 py-4 shadow-lg">
            <p className="quiet-label">Tap to learn</p>
            <p className="mt-1 font-display text-2xl normal-case text-ink" lang="vi">
              {selected.word}
            </p>
            <p className="mt-1 text-sm text-ink/60">
              {selected.meaning || "No meaning for this line yet — add English under the lyric."}
            </p>
            {(() => {
              const line = lines.find((l) => l.id === selected.lineId);
              const tokens = line ? lyricTokensForLine(line) : [];
              const idx = tokens.findIndex(
                (w) => w.normalize("NFC") === selected.word.normalize("NFC"),
              );
              const context = idx >= 0 ? line?.wordContexts?.[idx] : "";
              const phrase = line?.phraseMeanings?.find(
                (p) => idx >= p.start && idx <= p.end,
              );
              const tone =
                karaokeDoc?.lines
                  .find((l) => l.id === selected.lineId)
                  ?.tokens.find((tok) => tok.text === selected.word || selected.word.startsWith(tok.text))
                  ?.toneMetadata.label ?? "";
              return (
                <>
                  {context ? (
                    <p className="mt-1 text-sm text-ink/55">In this lyric: {context}</p>
                  ) : line?.textEn ? (
                    <p className="mt-1 text-sm text-ink/55">In this lyric: {line.textEn}</p>
                  ) : null}
                  {phrase ? (
                    <p className="mt-1 text-sm text-ink/70" lang="vi">
                      Phrase: {phrase.text} — {phrase.meaning}
                    </p>
                  ) : null}
                  {tone ? (
                    <p className="mt-1 text-sm text-ink/55" lang="vi">
                      Tone: {tone}
                    </p>
                  ) : null}
                </>
              );
            })()}
            {saveNote ? <p className="mt-1 text-xs text-ink/50">{saveNote}</p> : null}
            {voiceInfo ? (
              <p className="mt-2 text-xs text-ink/55">{voiceInfo.label}</p>
            ) : null}
            {(() => {
              const line = lines.find((l) => l.id === selected.lineId);
              const words = line ? splitWords(line.textVi) : [];
              const idx = words.findIndex(
                (w) => w.normalize("NFC") === selected.word.normalize("NFC"),
              );
              const phrases: string[] = [];
              if (idx >= 0 && idx < words.length - 1) {
                phrases.push(`${words[idx]} ${words[idx + 1]}`);
              }
              if (idx > 0) {
                phrases.push(`${words[idx - 1]} ${words[idx]}`);
              }
              return phrases.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {phrases.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="rounded-full bg-soft px-3 py-1 text-sm text-ink"
                      lang="vi"
                      onClick={() => {
                        const meaning = lookupWordMeaning(p, line?.textEn);
                        setSelected({
                          word: p,
                          lineId: selected.lineId,
                          meaning: meaning.meaningEn,
                          meaningSource: meaning.source,
                        });
                        onTapWord(p, line ?? lines[0]!, meaning.meaningEn);
                      }}
                    >
                      Phrase: {p}
                    </button>
                  ))}
                </div>
              ) : null;
            })()}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="teacher-btn-secondary flex-1"
                onClick={() => void hearSelection(selected.word)}
              >
                Normal pronunciation
              </button>
              <button
                type="button"
                className="teacher-btn-secondary flex-1"
                onClick={() => void hearSelection(selected.word, true)}
              >
                Slow pronunciation
              </button>
              <button
                type="button"
                className="teacher-btn-secondary flex-1"
                onClick={() => {
                  const line = lines.find((l) => l.id === selected.lineId);
                  try {
                    ensureVocabSaved({
                      expression: selected.word,
                      meaningEn: selected.meaning || selected.word,
                      originalSentence: line?.textVi || selected.word,
                      sourceLessonId: `karaoke:${songId}`,
                    });
                    setSaveNote(
                      findVocabByExpression(selected.word) ? "Saved on this device" : "Saved",
                    );
                  } catch {
                    setSaveNote("Couldn’t save. Retry.");
                  }
                }}
              >
                {findVocabByExpression(selected.word) ? "Saved" : "Save vocabulary"}
              </button>
              <button
                type="button"
                className="teacher-btn-secondary flex-1"
                onClick={() => {
                  const line = lines.find((l) => l.id === selected.lineId);
                  if (line) replayLine(line);
                }}
              >
                Replay current lyric
              </button>
              <button
                type="button"
                className="teacher-btn-primary flex-1"
                onClick={() => {
                  stopMyKaraokeVoice();
                  setSelected(null);
                  setSelectedTokenId(null);
                  setSpeakingTokenId(null);
                  setVoiceInfo(null);
                  if (resumeAfterWord.current) {
                    resumeAfterWord.current = false;
                    setPlaying(true);
                  }
                }}
              >
                Resume song
              </button>
            </div>
            <p className="mt-2 text-[11px] text-ink/40">
              Short phrases (e.g. “nhớ em”) appear above when neighbors exist on the line. Hear line
              speaks the whole lyric.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <button
          type="button"
          className="text-ink/45 underline-offset-2 hover:underline"
          onClick={() => audioInputRef.current?.click()}
        >
          Replace audio
        </button>
        <button
          type="button"
          className="text-coral underline-offset-2 hover:underline"
          onClick={() => void onDelete()}
        >
          Delete Song
        </button>
      </div>
    </div>
  );
}
