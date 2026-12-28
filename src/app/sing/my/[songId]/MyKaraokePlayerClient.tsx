"use client";

import { prefersCalmMotion } from "@/lib/prefs/comfort";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { BackLink } from "@/components/nav/BackLink";
import { formatKaraokeTime, KaraokePlayer } from "@/components/KaraokePlayer";
import { BilingualKaraokeStage } from "@/components/karaoke/BilingualKaraokeStage";
import { LyricSyncControls } from "@/components/karaoke/LyricSyncControls";
import { applyMyKaraokeLineSync, importedOffsetToAdjustMs, shiftLoop } from "@/lib/karaoke/lyricSync";
import { findFirstChorusIndex, findTimedLineAt, lineHasWordTiming } from "@/lib/myKaraoke/lyrics";
import { requestMyKaraokeAutoAlign } from "@/lib/myKaraoke/autoAlignClient";
import { applyCachedTranslations, requestMyKaraokeTranslate } from "@/lib/myKaraoke/autoTranslateClient";
import {
  lineHasDisplayEnglish,
  linesNeedingTranslate,
  MACHINE_TRANSLATION_NOTICE,
  songHasAnyEnglish,
  songHasMachineEnglish,
  stripIncompleteEnglish,
} from "@/lib/myKaraoke/applyTranslate";
import { loadDisplayPrefs, saveDisplayPrefs, type MyKaraokeDisplayPrefs } from "@/lib/myKaraoke/displayPrefs";
import { takeTranslateConsent } from "@/lib/myKaraoke/translateIntent";
import { ensureVocabSaved, findVocabByExpression } from "@/lib/vocab/store";
import { displayGlossesForLine, phraseMeaningAt } from "@/lib/myKaraoke/displayGlosses";
import { lyricTokensForLine, phraseTextForGloss } from "@/lib/myKaraoke/glossAlign";
import { myKaraokeToKaraokeSong } from "@/lib/myKaraoke/toKaraokeSong";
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
import { createLocalObjectUrl, revokeLocalObjectUrl } from "@/lib/sing/localMedia";

type Mode = "sync" | "sing";

type Selection = {
  word: string;
  lineId: string;
  /** First token of the selection, so a repeated word keeps its own place. */
  index: number;
  meaning: string;
  /** A dictionary meaning was not checked against this line. */
  fromDictionary: boolean;
};

/** Keeps the line to mark in view inside the list, without moving the page. */
function showNextLine(row: HTMLLIElement | null) {
  const list = row?.parentElement;
  if (row && list) list.scrollTop = row.offsetTop - list.clientHeight / 3;
}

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
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const resumeAfterWord = useRef(false);
  const [autoTranslate, setAutoTranslate] = useState(false);
  const [regenerateNext, setRegenerateNext] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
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
          "This song has no audio on this device. You can still read the words, or add the audio file.",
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
  const playbackLines = useMemo(
    () => applyMyKaraokeLineSync(lines, song?.lineSyncMs),
    [lines, song?.lineSyncMs],
  );
  const activeLine = useMemo(
    () => (song?.hasTiming ? findTimedLineAt(playbackLines, t + (song.lyricOffsetMs ?? 0) / 1000) : null),
    [song?.hasTiming, song?.lyricOffsetMs, playbackLines, t],
  );
  const karaokeDoc = useMemo(() => {
    if (!song || !playbackLines.length) return null;
    return myKaraokeToKaraokeSong({ ...song, lines: playbackLines }, playbackUrl || "");
  }, [song, playbackLines, playbackUrl]);

  useEffect(() => {
    if (!activeLine?.id) return;
    const el = document.getElementById(`mk-line-${activeLine.id}`);
    el?.scrollIntoView({ block: "nearest", behavior: prefersCalmMotion() ? "auto" : "smooth" });
  }, [activeLine?.id]);

  function persistLines(next: MyKaraokeLine[]) {
    const updated = updateMyKaraokeLines(songId, next);
    if (updated) {
      setSong(updated);
      setSyncIndex(nextUnsyncedIndex(next));
    }
  }

  /** Starts from the saved song, so an update from the audio player is never overwritten. */
  function patchSong(patch: (current: MyKaraokeSongMeta) => Partial<MyKaraokeSongMeta>) {
    const current = getMyKaraokeSong(songId) ?? song;
    if (current) setSong(upsertMyKaraokeSong({ ...current, ...patch(current) }));
  }

  function nudgeLyrics(deltaMs: number) {
    patchSong((s) => ({ lyricOffsetMs: (s.lyricOffsetMs ?? 0) - deltaMs }));
    setLoop((l) => shiftLoop(l, deltaMs));
  }

  /** When a line is heard in the audio, after the learner's timing shifts. */
  function audioTimesFor(line: MyKaraokeLine) {
    const shifted = playbackLines.find((l) => l.id === line.id) ?? line;
    if (shifted.start == null) return null;
    const offsetSec = (song?.lyricOffsetMs ?? 0) / 1000;
    const start = Math.max(0, shifted.start - offsetSec);
    return { start, end: shifted.end == null ? null : Math.max(start + 0.05, shifted.end - offsetSec) };
  }

  function pushUndo() {
    setUndoStack((s) => [...s.slice(-29), lines.map((l) => ({ ...l }))]);
  }

  function onNextLine() {
    if (!song) return;
    pushUndo();
    const marked = lines[syncIndex];
    const { lines: next, nextIndex } = markNextLineAt(lines, syncIndex, t + (song.lyricOffsetMs ?? 0) / 1000);
    persistLines(next);
    // The learner just placed this line by ear, so an earlier one-line shift no longer applies.
    if (marked && song.lineSyncMs?.[marked.id]) {
      patchSong((s) => ({ lineSyncMs: { ...s.lineSyncMs, [marked.id]: 0 } }));
    }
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
    const times = audioTimesFor(line);
    if (!times) return;
    setLoop(null);
    seek(times.start);
    setPlaying(true);
  }

  function loopLine(line: MyKaraokeLine) {
    const times = audioTimesFor(line);
    if (times?.end == null) return;
    setLoop({ start: times.start, end: times.end });
    seek(times.start);
    setPlaying(true);
  }

  function skipToChorus() {
    const idx = findFirstChorusIndex(lines);
    if (idx < 0) return;
    const times = audioTimesFor(lines[idx]!);
    if (times) {
      seek(times.start);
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
        setAlignNote("Add the audio file first, then try again.");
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
          `We couldn’t match the words to the music. You can do it yourself with Match words to music.`,
        );
        return;
      }
      const updated = upsertMyKaraokeSong({
        ...song,
        lines: align.lines,
        hasTiming: true,
        durationSec: align.durationSec || song.durationSec,
        lyricOffsetMs: 0,
        lineSyncMs: {},
      });
      setSong(updated);
      setMode("sing");
      setAlignNote(`The words now follow the music.`);
      seek(align.lines[0]?.start ?? 0);
    } finally {
      setAlignBusy(false);
    }
  }

  /** Meaning in this line. An untranslated line can only offer a dictionary meaning. */
  function selectAt(line: MyKaraokeLine, index: number, length = 1): Selection {
    const tokens = lyricTokensForLine(line);
    const glosses = displayGlossesForLine(line);
    const gloss =
      length === 1
        ? glosses.find((g) => index >= g.start && index <= g.end)
        : glosses.find((g) => g.start === index && g.end === index + length - 1);
    if (gloss?.textEn) {
      return {
        word: phraseTextForGloss(tokens, gloss),
        lineId: line.id,
        index: gloss.start,
        meaning: gloss.textEn,
        fromDictionary: false,
      };
    }
    const word = tokens.slice(index, index + length).join(" ");
    const meaning = lineHasDisplayEnglish(line) ? "" : lookupWordMeaning(word).meaningEn;
    return { word, lineId: line.id, index, meaning, fromDictionary: Boolean(meaning) };
  }

  function onTapWord(line: MyKaraokeLine, index: number, length = 1) {
    if (playing) {
      resumeAfterWord.current = true;
      setPlaying(false);
    }
    const next = selectAt(line, index, length);
    setSaveNote(null);
    setVoiceInfo(null);
    setSelected(next);
    setSelectedTokenId(karaokeDoc?.lines.find((l) => l.id === line.id)?.tokens[next.index]?.id ?? null);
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
          tr.detail || "Translation isn’t available right now. Finished lines stay saved — tap Retry.",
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
    if (!window.confirm("Delete this song, its lyrics, and its audio from this device?")) {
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
    return <div className="studio-shell px-4 py-10 text-sm text-ink/75">Loading…</div>;
  }

  const nextLine = lines[syncIndex] ?? null;
  const selectedLine = selected ? (lines.find((l) => l.id === selected.lineId) ?? null) : null;
  const selectedTokens = selectedLine ? lyricTokensForLine(selectedLine) : [];
  const selectedTone =
    selected && selected.word === selectedTokens[selected.index]
      ? karaokeDoc?.lines.find((l) => l.id === selected.lineId)?.tokens[selected.index]?.toneMetadata.label
      : undefined;
  const nearbyPhrases = selected
    ? [selected.index - 1, selected.index]
        .filter((i) => i >= 0 && i + 1 < selectedTokens.length)
        .map((i) => ({ index: i, text: `${selectedTokens[i]} ${selectedTokens[i + 1]}` }))
        .filter((p) => p.text !== selected.word)
    : [];

  const selectedPhrase = selected && selectedLine ? phraseMeaningAt(selectedLine, selected.index) : null;

  function closeSelection() {
    stopMyKaraokeVoice();
    setSelected(null);
    setSelectedTokenId(null);
    setSpeakingTokenId(null);
    setVoiceInfo(null);
    if (resumeAfterWord.current) {
      resumeAfterWord.current = false;
      setPlaying(true);
    }
  }

  return (
    <div className="studio-shell animate-riseIn">
      <h1 className="sr-only">{song.title}</h1>
      <div className="top-bar gap-2">
        <BackLink href="/sing/my" label="My songs" />
        <input
          className="min-h-11 w-full rounded-xl bg-transparent px-1 font-display text-[1.0625rem] text-ink"
          lang="vi"
          aria-label="Song title"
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
      </div>
      <p className="mt-3 text-sm text-ink/75">
        Only on this device.{song.hasTiming ? "" : " The words don’t follow the music yet."}
      </p>

      {gateError ? (
        <div className="ami-card mt-4 px-4 py-3 text-sm text-ink/75">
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
            mode === "sync" ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink"
          }`}
          onClick={() => setMode("sync")}
        >
          Match words to music
        </button>
        <button
          type="button"
          className={`flex-1 rounded-2xl px-3 py-2.5 text-sm font-medium ${
            mode === "sing" ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink"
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
            const saved = getMyKaraokeSong(songId)?.durationSec ?? song.durationSec;
            if (sec > 0 && Math.abs(sec - saved) > 0.5) patchSong(() => ({ durationSec: sec }));
          }}
          onPlaybackError={(msg) => setGateError(msg)}
          seekTo={seekTo}
          seekNonce={seekNonce}
        />
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={`${mode === "sync" ? "teacher-btn-secondary" : "teacher-btn-primary"} flex-1`}
          disabled={!playbackUrl}
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? null : <Icon name="play" size={18} />}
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
        <button type="button" className="teacher-btn-secondary px-3" onClick={skipToChorus}>
          Chorus
        </button>
        <button
          type="button"
          className="teacher-btn-secondary px-3"
          disabled={!playbackUrl || alignBusy || !lines.length}
          onClick={() => void onAutoTime()}
        >
          {alignBusy ? "Matching…" : "Match automatically"}
        </button>
      </div>
      {alignNote ? <p className="mt-2 text-xs text-ink/75">{alignNote}</p> : null}
      <input
        type="range"
        min={0}
        max={song.durationSec || 0}
        step={0.05}
        value={Math.min(t, song.durationSec || 0)}
        disabled={!playbackUrl}
        onChange={(e) => seek(Number(e.target.value))}
        className="mt-3 w-full accent-coral"
        aria-label="Song position"
      />
      <p className="mt-1 text-xs text-ink/75">
        {formatKaraokeTime(t)}
        {song.durationSec ? ` / ${formatKaraokeTime(song.durationSec)}` : ""}
        {loop ? " · repeating this line" : ""}
      </p>
      {song.hasTiming && mode === "sing" ? (
        <LyricSyncControls
          adjustMs={importedOffsetToAdjustMs(song.lyricOffsetMs)}
          currentLine={activeLine?.textVi ?? null}
          lines={lines.map((line) => ({
            id: line.id,
            textVi: line.textVi,
            adjustMs: song.lineSyncMs?.[line.id] ?? 0,
          }))}
          onNudge={nudgeLyrics}
          onReset={() => nudgeLyrics(song.lyricOffsetMs ?? 0)}
          onNudgeLine={(id, deltaMs) =>
            patchSong((s) => ({ lineSyncMs: { ...s.lineSyncMs, [id]: (s.lineSyncMs?.[id] ?? 0) + deltaMs } }))
          }
          onResetLines={() => patchSong(() => ({ lineSyncMs: {} }))}
        />
      ) : null}
      {loop ? (
        <button type="button" className="mt-1 text-link" onClick={() => setLoop(null)}>
          Stop repeating
        </button>
      ) : null}

      {mode === "sync" ? (
        <section className="ami-card mt-5 px-4 py-4" aria-labelledby="sync-heading">
          <h2 className="font-display text-lg text-ink" id="sync-heading">
            Match words to music
          </h2>
          <p className="mt-1 text-sm text-ink/75">
            Play the song and tap Mark next line each time a new line starts. Each tap is saved.
          </p>
          <ol className="relative mt-3 max-h-64 overflow-y-auto rounded-xl border border-rule" aria-label="Lines to match">
            {lines.map((line, i) => {
              const next = i === syncIndex && nextLine !== null;
              return (
                <li
                  key={line.id}
                  ref={next ? showNextLine : undefined}
                  className={`flex min-h-11 items-center gap-2.5 border-b border-rule px-3 py-2 last:border-b-0 ${next ? "bg-coral-soft" : ""}`}
                  aria-current={next ? "step" : undefined}
                >
                  <span className="flex w-5 shrink-0 justify-center text-leaf">
                    {line.start != null ? <Icon name="check" size={18} /> : null}
                  </span>
                  <span className={`min-w-0 flex-1 text-ink ${next ? "font-semibold" : ""}`} lang="vi">
                    {line.textVi}
                  </span>
                  <span className="shrink-0 text-xs text-ink/75">
                    {line.start != null ? formatKaraokeTime(line.start) : next ? "Next" : "Not timed"}
                  </span>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            className="teacher-btn-primary mt-3 w-full"
            disabled={!playbackUrl || !nextLine}
            onClick={onNextLine}
          >
            <Icon name="flag" size={18} />
            {nextLine ? "Mark next line" : "Every line is matched"}
          </button>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="teacher-btn-secondary"
              disabled={!undoStack.length}
              onClick={onUndo}
            >
              Undo
            </button>
            <button type="button" className="teacher-btn-secondary" onClick={() => setMode("sing")}>
              Done
            </button>
          </div>
        </section>
      ) : null}

      <section className="mt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="quiet-label">Lyrics</p>
          {!songHasAnyEnglish(lines) ? (
            <button
              type="button"
              className="text-link disabled:opacity-60"
              disabled={translateBusy}
              onClick={onTranslateClick}
            >
              {translateBusy ? "Translating…" : "Translate this song"}
            </button>
          ) : null}
        </div>
        {songHasAnyEnglish(lines) ? (
          <fieldset className="mt-3 flex flex-col gap-1 text-sm text-ink/75">
            <legend className="sr-only">Translation display</legend>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={displayPrefs.vietnamese}
                onChange={(e) => setPref("vietnamese", e.target.checked)}
              />
              Vietnamese lyrics
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={displayPrefs.words}
                onChange={(e) => setPref("words", e.target.checked)}
              />
              Word meanings
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={displayPrefs.sentence}
                onChange={(e) => setPref("sentence", e.target.checked)}
              />
              Full line in English
            </label>
          </fieldset>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {linesNeedingTranslate(lines).length && songHasAnyEnglish(lines) ? (
            <button type="button" className="text-link" disabled={translateBusy} onClick={onTranslateClick}>
              Translate missing lines
            </button>
          ) : null}
          {songHasAnyEnglish(lines) ? (
            <>
              <button
                type="button"
                className="text-link"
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
                  if (!manual && !window.confirm("Regenerate the translation for this song?")) {
                    return;
                  }
                  setRegenerateNext(true);
                  setShowTranslateNotice(true);
                }}
              >
                Regenerate translation
              </button>
              <button type="button" className="text-link" onClick={removeTranslations}>
                Remove translation
              </button>
            </>
          ) : null}
        </div>
        {songHasMachineEnglish(lines) && (displayPrefs.words || displayPrefs.sentence) ? (
          <p className="mt-2 text-sm text-ink/75">{MACHINE_TRANSLATION_NOTICE}</p>
        ) : null}
        {showTranslateNotice ? (
          <div className="ami-card mt-3 px-3 py-3 text-sm text-ink/75">
            <p className="font-medium text-ink">Would you like to translate this song?</p>
            <p className="mt-2">
              Only your lyrics will be sent for translation. Your music stays on your device.
            </p>
            <p className="mt-2">{MACHINE_TRANSLATION_NOTICE}</p>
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
                Translate to English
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
          <p className="mt-2 text-xs text-ink/75">{translateProgress || translateNote}</p>
        ) : null}
        {translateFailed ? (
          <button type="button" className="mt-2 text-link" onClick={() => void runTranslate()}>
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
              tapHint="Tap a word to see what it means here"
              onTapToken={(tok: LyricToken) => {
                const line = lines.find((l) => l.id === tok.lineId);
                const index =
                  karaokeDoc.lines
                    .find((l) => l.id === tok.lineId)
                    ?.tokens.findIndex((other) => other.id === tok.id) ?? -1;
                if (line && index >= 0) onTapWord(line, index);
              }}
              onHearPhrase={(line) => {
                const mk = lines.find((l) => l.id === line.id);
                if (mk) void hearSelection(mk.textVi);
              }}
            />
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
                  Repeat line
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
                      ? "bg-coral-soft ring-1 ring-coral/35"
                      : isNext
                        ? "bg-soft ring-1 ring-coral/20"
                        : "bg-soft/60"
                  }`}
                >
                  <div className="flex flex-wrap gap-x-1.5 gap-y-1" lang="vi">
                    {lyricTokensForLine(line).map((w, wi) => (
                      <button
                        key={`${line.id}-${wi}`}
                        type="button"
                        className={`rounded-md px-0.5 text-left text-lg leading-snug ${
                          isActive ? "font-semibold text-ink" : "text-ink/85"
                        }`}
                        onClick={() => onTapWord(line, wi)}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                  {displayPrefs.sentence && line.textEn ? (
                    <p className="mt-1 text-sm text-ink/75">
                      {line.textEn}
                      {line.translationSource === "machine" ? (
                        <span className="ml-1 text-xs text-ink/75">Machine translated</span>
                      ) : null}
                    </p>
                  ) : !line.textEn ? (
                    <input
                      className="mt-1 w-full bg-transparent text-sm text-ink/75 outline-none placeholder:text-ink/70"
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
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink/75">
                    <span>
                      {line.start != null
                        ? `${formatKaraokeTime(line.start)}–${formatKaraokeTime(line.end ?? line.start)}`
                        : "No time yet"}
                    </span>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setEditingLineId(editingLineId === line.id ? null : line.id)}
                    >
                      Edit time
                    </button>
                    {line.start != null ? (
                      <>
                        <button type="button" className="text-link" onClick={() => replayLine(line)}>
                          Replay line
                        </button>
                        <button type="button" className="text-link" onClick={() => loopLine(line)}>
                          Repeat line
                        </button>
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => void hearSelection(line.textVi)}
                        >
                          Hear line
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => void hearSelection(line.textVi)}
                      >
                        Hear line
                      </button>
                    )}
                  </div>
                  {editingLineId === line.id ? (
                    <div className="mt-2 flex gap-2">
                      <label className="flex-1 text-xs text-ink/75">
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
                      <label className="flex-1 text-xs text-ink/75">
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

      {selected && selectedLine ? (
        <div
          className="fixed inset-x-0 z-30 mx-auto max-w-lg px-4"
          style={{ bottom: "calc(var(--tab-bar) + env(safe-area-inset-bottom) + 0.5rem)" }}
          role="dialog"
          aria-label={`About ${selected.word}`}
        >
          <div className="ami-card max-h-[60dvh] overflow-y-auto border border-coral/20 !bg-paper px-4 py-4 shadow-lg">
            <p className="font-display text-2xl text-ink" lang="vi">
              {selected.word}
            </p>
            {selected.meaning ? (
              <p className="mt-1 text-ink">
                {selected.meaning}
                {selected.fromDictionary ? (
                  <span className="block text-sm text-ink/75">
                    Dictionary meaning. It may be different in this song.
                  </span>
                ) : null}
              </p>
            ) : (
              <p className="mt-1 text-sm text-ink/80">
                {selectedLine.textEn
                  ? "We don’t have a reliable meaning for this word on its own here."
                  : "No meaning yet. Translate the song to see what this line says."}
              </p>
            )}
            {selectedPhrase && selectedPhrase.text !== selected.word ? (
              <p className="mt-1 text-sm text-ink/80">
                Phrase: <span lang="vi">{selectedPhrase.text}</span> — {selectedPhrase.meaning}
              </p>
            ) : null}
            {selectedLine.textEn ? (
              <p className="mt-2 text-sm text-ink/80">Whole line: {selectedLine.textEn}</p>
            ) : null}
            {selectedLine.translationSource === "machine" ? (
              <p className="mt-1 text-sm text-ink/75">{MACHINE_TRANSLATION_NOTICE}</p>
            ) : null}
            {selectedTone && selectedTone !== "unknown" ? (
              <p className="mt-1 text-sm text-ink/80">
                Spoken tone: <span lang="vi">{selectedTone}</span>. The song’s melody can sound different.
              </p>
            ) : null}
            {nearbyPhrases.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {nearbyPhrases.map((p) => (
                  <button
                    key={p.index}
                    type="button"
                    className="rounded-full bg-soft px-4 text-sm text-ink"
                    lang="vi"
                    onClick={() => onTapWord(selectedLine, p.index, 2)}
                  >
                    {p.text}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                className="teacher-btn-secondary px-3"
                onClick={() => void hearSelection(selected.word)}
              >
                Hear it spoken
              </button>
              <button
                type="button"
                className="teacher-btn-secondary px-3"
                onClick={() => void hearSelection(selected.word, true)}
              >
                Spoken slowly
              </button>
              {selected.meaning ? (
                <button
                  type="button"
                  className="teacher-btn-secondary px-3"
                  onClick={() => {
                    try {
                      ensureVocabSaved({
                        expression: selected.word,
                        meaningEn: selected.meaning,
                        originalSentence: selectedLine.textVi,
                        sourceLessonId: `karaoke:${songId}`,
                      });
                      setSaveNote("Saved to your words.");
                    } catch {
                      setSaveNote("We couldn’t save that. Try again.");
                    }
                  }}
                >
                  {findVocabByExpression(selected.word) ? "Saved" : "Save word"}
                </button>
              ) : null}
              {selectedLine.start != null && playbackUrl ? (
                <button
                  type="button"
                  className="teacher-btn-secondary px-3"
                  onClick={() => replayLine(selectedLine)}
                >
                  Hear it sung
                </button>
              ) : null}
            </div>
            {saveNote || voiceInfo ? (
              <p className="mt-2 text-sm text-ink/80" role="status">
                {saveNote ?? voiceInfo?.label}
              </p>
            ) : null}
            <button type="button" className="teacher-btn-primary mt-3 w-full" onClick={closeSelection}>
              {resumeAfterWord.current ? "Resume song" : "Close"}
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <button type="button" className="text-link" onClick={() => audioInputRef.current?.click()}>
          Replace audio
        </button>
        <button type="button" className="text-link" onClick={() => void onDelete()}>
          Delete song
        </button>
      </div>
    </div>
  );
}
