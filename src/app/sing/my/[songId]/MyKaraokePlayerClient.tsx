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
  songHasAnyEnglish,
  songHasMachineEnglish,
  stripIncompleteEnglish,
} from "@/lib/myKaraoke/applyTranslate";
import { linePhraseGlosses, lyricTokensForLine, phraseTextForGloss } from "@/lib/myKaraoke/glossAlign";
import {
  hasSeenTranslateNotice,
  markTranslateNoticeSeen,
} from "@/lib/myKaraoke/translateCache";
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
    setSyncIndex(nextUnsyncedIndex(nextSong.lines));
    setMode(nextSong.hasTiming ? "sing" : "sync");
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

  const lines = song?.lines ?? [];
  const activeLine = useMemo(
    () => (song?.hasTiming ? findTimedLineAt(lines, t) : null),
    [song?.hasTiming, lines, t],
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
    const meaning = meaningForTap(word, glossEn);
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

  async function hearSelection(text: string) {
    setMuted(true);
    const result = await hearMyKaraokeText(text);
    setVoiceInfo(result);
    setMuted(false);
  }

  async function runTranslate() {
    if (!song || translateBusy) return;
    setTranslateFailed(false);
    setTranslateBusy(true);
    setTranslateNote("Translating lyrics… playback can continue.");
    try {
      const tr = await requestMyKaraokeTranslate({
        songId,
        lines,
        onProgress: (done, total) => {
          setTranslateNote(`Translating lyrics… ${Math.min(done, total)} / ${total}`);
        },
      });
      if (!tr.ok) {
        setTranslateFailed(true);
        setTranslateNote(
          tr.detail ||
            "Translation isn’t available right now. Original lyrics still play — tap Retry.",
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
      setTranslateNote(
        tr.fromCache
          ? "Loaded the saved translation for this lyric revision."
          : "Machine translated.",
      );
    } finally {
      setTranslateBusy(false);
    }
  }

  function onTranslateClick() {
    if (!song) return;
    if (songHasMachineEnglish(lines) && !translateFailed) {
      const next = !showEnglish;
      setShowEnglish(next);
      const updated = upsertMyKaraokeSong({ ...song, showEnglish: next });
      setSong(updated);
      return;
    }
    if (!hasSeenTranslateNotice()) {
      setShowTranslateNotice(true);
      return;
    }
    void runTranslate();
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
          <button
            type="button"
            className="text-xs text-coral underline-offset-2 hover:underline disabled:opacity-50"
            disabled={translateBusy}
            onClick={onTranslateClick}
          >
            {translateBusy
              ? "Translating…"
              : songHasMachineEnglish(lines) && !translateFailed
                ? showEnglish
                  ? "Hide English"
                  : "Show English"
                : "Translate to English"}
          </button>
        </div>
        <p className="mt-1 text-xs text-ink/45">
          {mode === "sing"
            ? "Same lyric view as catalog karaoke — word fill, gloss under each word or phrase, line translation. Enhanced .lrc word stamps used when present; otherwise words are paced evenly across the timed line (display only)."
            : "Original Vietnamese stays playable. Translate to English when you want glosses and a natural line translation."}
        </p>
        {showTranslateNotice ? (
          <div className="ami-card mt-3 px-3 py-3 text-sm text-ink/70">
            <p>
              Lyric text, not the audio file, is sent to the translation service. Playback can
              continue while English is prepared.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="teacher-btn-primary flex-1 py-2 text-sm"
                onClick={() => {
                  markTranslateNoticeSeen();
                  setShowTranslateNotice(false);
                  void runTranslate();
                }}
              >
                Translate lyrics
              </button>
              <button
                type="button"
                className="teacher-btn-secondary flex-1 py-2 text-sm"
                onClick={() => setShowTranslateNotice(false)}
              >
                Not now
              </button>
            </div>
          </div>
        ) : null}
        {translateNote ? <p className="mt-2 text-xs text-ink/55">{translateNote}</p> : null}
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
              currentMs={song.hasTiming ? secToMs(t) : -1}
              mode="learn"
              selectedId={selectedTokenId}
              speakingId={speakingTokenId}
              showEnglish={showEnglish && songHasAnyEnglish(lines)}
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
                  {showEnglish && line.textEn ? (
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
            <p className="mt-1 text-[11px] text-ink/40">
              Meaning source: {selected.meaningSource}
              {selected.word.includes(" ") ? "" : ""}
            </p>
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
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="teacher-btn-secondary flex-1"
                onClick={() => void hearSelection(selected.word)}
              >
                Hear it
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
                }}
              >
                Back to song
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
