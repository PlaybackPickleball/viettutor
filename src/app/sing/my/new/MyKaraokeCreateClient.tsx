"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { requestMyKaraokeAutoAlign } from "@/lib/myKaraoke/autoAlignClient";
import { readAudioSongMeta, stripVietnameseAccents } from "@/lib/myKaraoke/audioMeta";
import {
  clearImportDraft,
  clearImportDraftAudio,
  loadImportDraftAudio,
  readImportDraft,
  saveImportDraftAudio,
  writeImportDraft,
} from "@/lib/myKaraoke/importDraft";
import { parseLrc, parsePlainLyrics, withLineIds } from "@/lib/myKaraoke/lyrics";
import {
  formatTrackDuration,
  lyricsFromLrclibHit,
  searchLrclib,
  type LrclibHit,
} from "@/lib/myKaraoke/lrclib";
import { MACHINE_TRANSLATION_NOTICE } from "@/lib/myKaraoke/applyTranslate";
import { rememberTranslateConsent } from "@/lib/myKaraoke/translateIntent";
import { probeAudioDuration } from "@/lib/sing/localMedia";
import {
  attachMyKaraokeAudio,
  createMyKaraokeDraft,
  setPermissionAck,
  upsertMyKaraokeSong,
} from "@/lib/myKaraoke/store";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";

type ImportMode = "search" | "lrc" | "paste" | "manual";

export function MyKaraokeCreateClient() {
  const router = useRouter();
  const audioRef = useRef<HTMLInputElement | null>(null);
  const lyricsFileRef = useRef<HTMLInputElement | null>(null);
  const lyricsAreaRef = useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [rawVi, setRawVi] = useState("");
  const [rawEn, setRawEn] = useState("");
  const [lines, setLines] = useState<MyKaraokeLine[]>([]);
  const [hasTiming, setHasTiming] = useState(false);
  const [permissionAck, setAck] = useState(false);
  const [autoTime, setAutoTime] = useState(true);
  const [audioName, setAudioName] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [lyricsNote, setLyricsNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("Saving on this device…");
  const [formError, setFormError] = useState<string | null>(null);
  const [lrclibHits, setLrclibHits] = useState<LrclibHit[]>([]);
  const [lrclibNote, setLrclibNote] = useState<string | null>(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("search");
  const [lyricsReady, setLyricsReady] = useState(false);
  const [savedSongId, setSavedSongId] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    const draft = readImportDraft();
    if (draft) {
      setTitle(draft.title);
      setArtist(draft.artist);
      setAlbum(draft.album);
      setRawVi(draft.rawVi);
      setRawEn(draft.rawEn);
      setLines(draft.lines);
      setHasTiming(draft.hasTiming);
      setAck(draft.permissionAck);
      setAutoTime(draft.autoTime);
      setAudioName(draft.audioName);
      setDurationSec(draft.durationSec);
      setLyricsReady(draft.lyricsReady);
    }
    void loadImportDraftAudio().then((file) => {
      if (file) {
        setAudioFile(file);
        setAudioName(file.name);
      }
      setRestored(true);
    });
  }, []);

  useEffect(() => {
    if (!restored) return;
    writeImportDraft({
      title,
      artist,
      album,
      rawVi,
      rawEn,
      lines,
      hasTiming,
      permissionAck,
      autoTime,
      audioName,
      durationSec,
      lyricsReady,
    });
  }, [
    restored,
    title,
    artist,
    album,
    rawVi,
    rawEn,
    lines,
    hasTiming,
    permissionAck,
    autoTime,
    audioName,
    durationSec,
    lyricsReady,
  ]);

  function markLyricsReady(nextLines: MyKaraokeLine[], timed: boolean, note: string) {
    setLines(nextLines);
    setHasTiming(timed);
    setLyricsNote(note);
    setLyricsReady(nextLines.length > 0);
    if (timed) setAutoTime(false);
  }

  function applyLyricText(text: string, source: string) {
    if (/\[\d{1,2}:\d{2}/.test(text)) {
      const parsed = parseLrc(text);
      setRawVi(parsed.lines.map((l) => l.textVi).join("\n"));
      setRawEn(parsed.lines.map((l) => l.textEn).join("\n"));
      if (parsed.titleHint && !title.trim()) setTitle(parsed.titleHint);
      markLyricsReady(
        parsed.lines,
        parsed.hasTiming,
        parsed.hasTiming
          ? `Imported ${parsed.lines.length} timed lines from ${source}.`
          : `Imported text from ${source} without usable timestamps.`,
      );
      return;
    }
    setRawVi(text);
    const next = withLineIds(parsePlainLyrics(text, rawEn));
    markLyricsReady(next, false, `Imported plain text from ${source} — ${next.length} lines.`);
  }

  async function onFindLyrics(withoutAccents = false) {
    setLrclibNote(null);
    setLrclibHits([]);
    setPreviewId(null);
    setSearchBusy(true);
    try {
      const hits = await searchLrclib({
        title: title || audioName || "",
        artist,
        durationSec,
        withoutAccents,
      });
      setLrclibHits(hits);
      if (!hits.length) {
        setLrclibNote(
          "No matches found. Try searching without Vietnamese accents, or use only the song title.",
        );
      } else {
        setLrclibNote(
          `${hits.length} ${hits.length === 1 ? "match" : "matches"}. Choose one — nothing is selected automatically.`,
        );
      }
    } catch (err) {
      setLrclibNote(
        err instanceof Error
          ? `${err.message} You can still paste lyrics, upload an LRC file, or open a lyrics website.`
          : "Lyrics search failed. Manual import is still available.",
      );
    } finally {
      setSearchBusy(false);
    }
  }

  function onLrclibPick(hit: LrclibHit) {
    const lyrics = lyricsFromLrclibHit(hit);
    if (!lyrics) {
      setLrclibNote("That match has no lyrics. Try another result or enter lyrics yourself.");
      return;
    }
    if (!title.trim()) setTitle(hit.trackName);
    if (!artist.trim() && hit.artistName) setArtist(hit.artistName);
    applyLyricText(lyrics.text, lyrics.synced ? "synchronized lyrics" : "plain lyrics");
    setLrclibHits([]);
  }

  function onLyricsFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      applyLyricText(text, file.name);
    };
    reader.onerror = () => {
      setLyricsNote("Couldn’t read that lyrics file. Paste the text instead.");
    };
    reader.readAsText(file);
  }

  async function onPasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setLyricsNote("The clipboard is empty. Paste into the lyrics box instead.");
        return;
      }
      applyLyricText(text, "clipboard");
    } catch {
      setLyricsNote("Clipboard permission was not granted. Paste into the lyrics box instead.");
      lyricsAreaRef.current?.focus();
    }
  }

  async function onAudioPick(file: File | null) {
    setAudioError(null);
    if (!file) return;
    const okType =
      file.type.includes("audio") || /\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(file.name);
    if (!okType) {
      setAudioError(
        "That file type isn’t supported. Use MP3, M4A, WAV, OGG, AAC, or WebM. Your lyrics were kept.",
      );
      return;
    }
    setAudioFile(file);
    setAudioName(file.name);
    const duration = await probeAudioDuration(file);
    setDurationSec(duration);
    const meta = await readAudioSongMeta(file);
    if (!title.trim()) setTitle(meta.title);
    if (!artist.trim()) setArtist(meta.artist);
    if (!album.trim()) setAlbum(meta.album);
    try {
      await saveImportDraftAudio(file, duration);
    } catch {
      setAudioError("Audio is ready for this visit. If you leave, you may need to choose the file again.");
    }
  }

  async function saveSong(): Promise<string | null> {
    setFormError(null);
    if (!permissionAck) {
      setFormError("Confirm you are using songs you purchased or already own, for your own learning.");
      return null;
    }
    const built = lines.length ? lines : withLineIds(parsePlainLyrics(rawVi, rawEn));
    if (!built.length) {
      setFormError("Add Vietnamese lyrics so you can sing along.");
      return null;
    }

    setBusy(true);
    setBusyLabel("Saving on this device…");
    try {
      let song = createMyKaraokeDraft(title || built[0]!.textVi.slice(0, 48));
      song = upsertMyKaraokeSong({
        ...song,
        title: (title || built[0]!.textVi).slice(0, 80),
        lines: built,
        hasTiming,
        permissionAck: true,
      });
      setPermissionAck(song.id, true);

      if (audioFile) {
        const result = await attachMyKaraokeAudio(song.id, audioFile);
        if ("error" in result) {
          setAudioError(result.error);
          return song.id;
        }
        song = result.song;
        const needsAuto =
          autoTime && (!hasTiming || !built.some((line) => (line.words?.length ?? 0) > 0));
        if (needsAuto) {
          setBusyLabel("Auto-timing like catalog karaoke…");
          const align = await requestMyKaraokeAutoAlign({
            songId: song.id,
            title: song.title,
            audio: audioFile,
            audioFileName: audioFile.name,
            lyricsVi: built.map((line) => line.textVi),
            lyricsEn: built.map((line) => line.textEn),
            isolateVocals: false,
            model: "tiny",
          });
          if (align.ok) {
            song = upsertMyKaraokeSong({
              ...song,
              lines: align.lines,
              hasTiming: true,
              durationSec: align.durationSec || song.durationSec,
            });
          } else {
            setFormError(
              `Saved without auto-time (${align.error}). Use Sync manually, or retry Auto-time on the song page.`,
            );
          }
        }
      }

      clearImportDraft();
      await clearImportDraftAudio();
      return song.id;
    } catch {
      setFormError("Couldn’t save on this device. Check browser storage and try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function openSaved(kind: "translate" | "preview" | "timing") {
    const id = savedSongId || (await saveSong());
    if (!id) return;
    setSavedSongId(id);
    if (kind === "translate") {
      rememberTranslateConsent(id);
      router.push(`/sing/my/${id}`);
      return;
    }
    router.push(kind === "timing" ? `/sing/my/${id}?timing=1` : `/sing/my/${id}`);
  }

  const previewHit = lrclibHits.find((hit) => hit.id === previewId) ?? null;
  const previewText = previewHit
    ? (previewHit.syncedLyrics || previewHit.plainLyrics || "").split("\n").slice(0, 8).join("\n")
    : "";

  return (
    <div className="studio-shell scene-wash animate-riseIn pb-28">
      <div className="flex items-start justify-between gap-3">
        <BrandMark />
        <Link href="/sing/my" className="text-sm text-ink/45 underline-offset-2 hover:underline">
          My Karaoke
        </Link>
      </div>

      <h1 className="mt-6 font-display text-3xl text-ink">Upload song + lyrics</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/60">
        Choose audio, find lyrics, then sing. The song stays on this device.
      </p>

      <p className="quiet-label mt-6">1 · Audio</p>
      <input
        ref={audioRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/*,.mp3,.m4a,.wav,.ogg,.aac,.webm"
        className="hidden"
        onChange={(e) => void onAudioPick(e.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        className="teacher-btn-secondary mt-2 min-h-12 w-full"
        onClick={() => audioRef.current?.click()}
      >
        {audioName ? `Audio: ${audioName}` : "Choose supported audio"}
      </button>
      {audioError ? <p className="mt-2 text-sm text-coral">{audioError}</p> : null}
      {durationSec > 0 ? (
        <p className="mt-2 text-xs text-ink/50">Duration {formatTrackDuration(durationSec)}</p>
      ) : null}

      <label className="quiet-label mt-5 block" htmlFor="mk-title">
        Song title
      </label>
      <input
        id="mk-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="ami-card mt-1 min-h-12 w-full px-4 py-3 text-ink"
        placeholder="Song title"
      />
      <label className="quiet-label mt-3 block" htmlFor="mk-artist">
        Artist
      </label>
      <input
        id="mk-artist"
        value={artist}
        onChange={(e) => setArtist(e.target.value)}
        className="ami-card mt-1 min-h-12 w-full px-4 py-3 text-ink"
        placeholder="Artist"
      />

      {audioFile ? (
        <section className="ami-card mt-6 px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="quiet-label">2 · Find your lyrics</p>
              <h2 className="mt-1 font-display text-2xl text-ink">Find your lyrics</h2>
            </div>
            <span className="rounded-full bg-soft px-2.5 py-1 text-[11px] font-medium text-jade">
              LRC recommended — automatic timing
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink/70">
            Search using the song title and artist. Copy the lyrics or download a synchronized .LRC
            file when available, then return here to import it.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <a
              href="https://lrclib.net/"
              target="_blank"
              rel="noopener noreferrer"
              className="teacher-btn-secondary flex min-h-14 flex-col items-start px-4 py-3 text-left"
            >
              <span className="font-medium text-ink">Search LRCLIB ↗</span>
              <span className="mt-1 text-xs text-ink/55">Find synchronized lyrics for your song.</span>
            </a>
            <a
              href="https://www.lyricsify.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="teacher-btn-secondary flex min-h-14 flex-col items-start px-4 py-3 text-left"
            >
              <span className="font-medium text-ink">Search Lyricsify ↗</span>
              <span className="mt-1 text-xs text-ink/55">Explore another lyrics library.</span>
            </a>
          </div>
          <details className="mt-4 rounded-2xl bg-soft/70 px-3 py-3 text-sm text-ink/70">
            <summary className="cursor-pointer font-medium text-ink">What is an LRC file?</summary>
            <p className="mt-2 leading-relaxed">
              An LRC file contains song lyrics with timestamps. It allows ÁMi Viet to highlight lyrics
              as your music plays, without requiring you to manually synchronize every sentence.
            </p>
          </details>

          <button
            type="button"
            className="teacher-btn-primary mt-4 min-h-12 w-full"
            disabled={searchBusy || (!title.trim() && !artist.trim())}
            onClick={() => void onFindLyrics(false)}
          >
            {searchBusy ? "Searching…" : "Find lyrics"}
          </button>
          {stripVietnameseAccents(title) !== title || stripVietnameseAccents(artist) !== artist ? (
            <button
              type="button"
              className="mt-2 text-sm text-coral underline-offset-2 hover:underline"
              disabled={searchBusy}
              onClick={() => void onFindLyrics(true)}
            >
              Search without Vietnamese accents
            </button>
          ) : null}
          {lrclibNote ? <p className="mt-2 text-sm text-ink/60">{lrclibNote}</p> : null}
          {lrclibHits.length ? (
            <ul className="mt-3 space-y-2">
              {lrclibHits.map((hit) => (
                <li key={hit.id} className="rounded-2xl bg-soft/80 px-3 py-3">
                  <p className="font-medium text-ink">{hit.trackName}</p>
                  <p className="text-sm text-ink/60">
                    {hit.artistName || "Unknown artist"}
                    {hit.albumName ? ` · ${hit.albumName}` : ""}
                    {hit.duration ? ` · ${formatTrackDuration(hit.duration)}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                    {hit.syncedLyrics ? (
                      <span className="rounded-full bg-paper px-2 py-1 text-jade">Synced lyrics available</span>
                    ) : null}
                    {hit.plainLyrics ? (
                      <span className="rounded-full bg-paper px-2 py-1 text-ink/60">Plain lyrics available</span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      className="teacher-btn-secondary min-h-11 flex-1 text-sm"
                      onClick={() => setPreviewId(previewId === hit.id ? null : hit.id)}
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      className="teacher-btn-primary min-h-11 flex-1 text-sm"
                      onClick={() => onLrclibPick(hit)}
                    >
                      Use these lyrics
                    </button>
                  </div>
                  {previewId === hit.id ? (
                    <pre className="mt-3 whitespace-pre-wrap text-xs text-ink/70" lang="vi">
                      {previewText || "No lyric preview for this match."}
                    </pre>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <p className="quiet-label mt-6">3 · Lyrics</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(
          [
            ["search", "Search for lyrics automatically"],
            ["lrc", "Upload .LRC file"],
            ["paste", "Paste lyrics"],
            ["manual", "Enter lyrics manually"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`min-h-12 rounded-2xl px-3 py-2 text-sm ${
              importMode === id ? "bg-coral text-white" : "bg-soft text-ink"
            }`}
            onClick={() => {
              setImportMode(id);
              if (id === "lrc") lyricsFileRef.current?.click();
              if (id === "paste") void onPasteFromClipboard();
              if (id === "manual" || id === "paste") lyricsAreaRef.current?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <input
        ref={lyricsFileRef}
        type="file"
        accept=".lrc,.txt,text/plain"
        className="hidden"
        onChange={(e) => onLyricsFile(e.target.files?.[0] ?? null)}
      />

      <label className="quiet-label mt-4 block" htmlFor="mk-lyrics">
        Vietnamese lyrics
      </label>
      <textarea
        id="mk-lyrics"
        ref={lyricsAreaRef}
        value={rawVi}
        onChange={(e) => {
          setRawVi(e.target.value);
          setLyricsReady(false);
        }}
        rows={8}
        lang="vi"
        className="ami-card mt-1 w-full px-3 py-2 text-sm"
        placeholder={"Nhớ em nhiều\nNhớ em nhiều\n…"}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="teacher-btn-secondary min-h-11 flex-1"
          onClick={() => {
            const next = withLineIds(parsePlainLyrics(rawVi, rawEn));
            markLyricsReady(
              next,
              false,
              next.length ? `${next.length} lines ready.` : "Add at least one lyric line.",
            );
          }}
        >
          Use these lyrics
        </button>
        <button
          type="button"
          className="teacher-btn-secondary min-h-11 flex-1"
          onClick={() => {
            setLines([]);
            setRawVi("");
            setHasTiming(false);
            setLyricsReady(false);
            setLyricsNote("Lyrics cleared. Your audio is still here.");
          }}
        >
          Replace lyrics
        </button>
      </div>
      {lyricsNote ? <p className="mt-2 text-xs text-ink/50">{lyricsNote}</p> : null}

      {lines.length ? (
        <ul className="ami-card mt-4 max-h-48 space-y-1 overflow-y-auto px-3 py-3 text-sm">
          {lines.map((line, i) => (
            <li key={line.id} className="flex gap-2">
              <span className="w-6 shrink-0 text-ink/35">{i + 1}</span>
              <span lang="vi" className="text-ink">
                {line.textVi}
              </span>
              {line.start != null ? (
                <span className="ml-auto shrink-0 text-[11px] text-ink/40">{line.start.toFixed(1)}s</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {lyricsReady ? (
        <div className="ami-card mt-5 px-4 py-4">
          <p className="font-medium text-jade">Your lyrics are ready!</p>
          <p className="mt-1 text-sm text-ink/60">
            Translate to English sends only the lyrics. Your music stays on your device.
          </p>
          <p className="mt-1 text-sm text-ink/60">{MACHINE_TRANSLATION_NOTICE}</p>
          <p className="mt-1 text-sm text-ink/60">
            {hasTiming
              ? "Timestamps are ready. You can still adjust timing after opening the song."
              : "These lyrics are not timed yet. You can sync them on the song page."}
          </p>
          {formError ? <p className="mt-2 text-sm text-coral">{formError}</p> : null}
          <button
            type="button"
            className="teacher-btn-primary mt-3 min-h-12 w-full"
            disabled={busy}
            onClick={() => void openSaved("translate")}
          >
            Translate to English
          </button>
          <button
            type="button"
            className="teacher-btn-secondary mt-2 min-h-12 w-full"
            disabled={busy}
            onClick={() => void openSaved("preview")}
          >
            Preview karaoke
          </button>
          <button
            type="button"
            className="teacher-btn-secondary mt-2 min-h-12 w-full"
            disabled={busy}
            onClick={() => void openSaved("timing")}
          >
            Edit timing
          </button>
        </div>
      ) : null}

      <label className="mt-5 flex items-start gap-3 text-sm text-ink/70">
        <input
          type="checkbox"
          className="mt-1"
          checked={autoTime}
          onChange={(e) => setAutoTime(e.target.checked)}
          disabled={!audioFile}
        />
        <span>
          Auto-time with audio when lyrics are not already synchronized. Skip this if you imported a
          timed LRC file.
        </span>
      </label>

      <label className="mt-4 flex items-start gap-3 text-sm text-ink/70">
        <input
          type="checkbox"
          className="mt-1"
          checked={permissionAck}
          onChange={(e) => setAck(e.target.checked)}
        />
        <span>
          Use songs you purchased or already own. This is for your own learning.
        </span>
      </label>

      {formError ? <p className="mt-3 text-sm text-coral">{formError}</p> : null}

      {!lyricsReady ? (
        <button
          type="button"
          className="teacher-btn-primary mt-5 min-h-12 w-full"
          disabled={busy}
          onClick={() => {
            const next = lines.length ? lines : withLineIds(parsePlainLyrics(rawVi, rawEn));
            if (next.length) markLyricsReady(next, hasTiming && lines.length > 0, `${next.length} lines ready.`);
            else setFormError("Add Vietnamese lyrics so you can sing along.");
          }}
        >
          {busy ? busyLabel : "Continue"}
        </button>
      ) : null}
    </div>
  );
}
