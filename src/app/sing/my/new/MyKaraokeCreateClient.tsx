"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { requestMyKaraokeAutoAlign } from "@/lib/myKaraoke/autoAlignClient";
import { parseLrc, parsePlainLyrics, withLineIds } from "@/lib/myKaraoke/lyrics";
import { lyricsFromLrclibHit, searchLrclib, type LrclibHit } from "@/lib/myKaraoke/lrclib";
import { rememberTranslateConsent } from "@/lib/myKaraoke/translateIntent";
import {
  attachMyKaraokeAudio,
  createMyKaraokeDraft,
  setPermissionAck,
  upsertMyKaraokeSong,
} from "@/lib/myKaraoke/store";
import type { MyKaraokeLine } from "@/lib/myKaraoke/types";

export function MyKaraokeCreateClient() {
  const router = useRouter();
  const audioRef = useRef<HTMLInputElement | null>(null);
  const lyricsFileRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [rawVi, setRawVi] = useState("");
  const [rawEn, setRawEn] = useState("");
  const [lines, setLines] = useState<MyKaraokeLine[]>([]);
  const [hasTiming, setHasTiming] = useState(false);
  const [permissionAck, setAck] = useState(false);
  const [autoTime, setAutoTime] = useState(true);
  const [audioName, setAudioName] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [lyricsNote, setLyricsNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("Saving on this device…");
  const [formError, setFormError] = useState<string | null>(null);
  const [lrclibQuery, setLrclibQuery] = useState("");
  const [lrclibHits, setLrclibHits] = useState<LrclibHit[]>([]);
  const [lrclibNote, setLrclibNote] = useState<string | null>(null);
  const [savedSongId, setSavedSongId] = useState<string | null>(null);

  function rebuildPlain() {
    const next = withLineIds(parsePlainLyrics(rawVi, rawEn));
    setLines(next);
    setHasTiming(false);
    setLyricsNote(
      next.length
        ? `${next.length} editable lines — accents kept; repeated choruses stay as separate lines.`
        : null,
    );
  }

  function applyLyricText(text: string, source: string) {
    if (/\[\d{1,2}:\d{2}/.test(text)) {
      const parsed = parseLrc(text);
      setLines(parsed.lines);
      setHasTiming(parsed.hasTiming);
      setRawVi(parsed.lines.map((l) => l.textVi).join("\n"));
      setRawEn(parsed.lines.map((l) => l.textEn).join("\n"));
      if (parsed.titleHint && !title.trim()) setTitle(parsed.titleHint);
      setLyricsNote(
        parsed.hasTiming
          ? `Imported ${parsed.lines.length} timed lines from ${source}.`
          : `Imported text from ${source} without usable timestamps.`,
      );
      return;
    }
    setRawVi(text);
    const next = withLineIds(parsePlainLyrics(text, rawEn));
    setLines(next);
    setHasTiming(false);
    setLyricsNote(`Imported plain text from ${source} — ${next.length} lines.`);
  }

  async function onLrclibSearch() {
    setLrclibNote(null);
    setLrclibHits([]);
    try {
      const hits = await searchLrclib(lrclibQuery || title);
      setLrclibHits(hits);
      setLrclibNote(hits.length ? `${hits.length} LRCLIB matches.` : "No LRCLIB lyrics matched.");
    } catch {
      setLrclibNote("Couldn’t search LRCLIB. Paste lyrics or import a file instead.");
    }
  }

  function onLrclibPick(hit: LrclibHit) {
    const lyrics = lyricsFromLrclibHit(hit);
    if (!lyrics) {
      setLrclibNote("That match has no lyrics.");
      return;
    }
    if (!title.trim()) setTitle(hit.trackName);
    applyLyricText(lyrics.text, lyrics.synced ? "LRCLIB synced lyrics" : "LRCLIB");
    setLrclibHits([]);
  }

  function onLyricsFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      if (/\.lrc$/i.test(file.name) || /\[\d{1,2}:\d{2}/.test(text)) {
        const parsed = parseLrc(text);
        setLines(parsed.lines);
        setHasTiming(parsed.hasTiming);
        setRawVi(parsed.lines.map((l) => l.textVi).join("\n"));
        setRawEn(parsed.lines.map((l) => l.textEn).join("\n"));
        if (parsed.titleHint && !title.trim()) setTitle(parsed.titleHint);
        setLyricsNote(
          parsed.hasTiming
            ? parsed.hasWordTiming
              ? `Imported ${parsed.lines.length} lines from timed .lrc with real word timing.`
              : `Imported ${parsed.lines.length} lines from timed .lrc (line timing). Auto-time can still refine word clocks.`
            : `Imported text from .lrc without usable timestamps.`,
        );
      } else {
        setRawVi(text);
        const next = withLineIds(parsePlainLyrics(text, rawEn));
        setLines(next);
        setHasTiming(false);
        setLyricsNote(`Imported plain text — ${next.length} lines.`);
      }
    };
    reader.onerror = () => {
      setLyricsNote("Couldn’t read that lyrics file. Paste the text instead.");
    };
    reader.readAsText(file);
  }

  function onAudioPick(file: File | null) {
    setAudioError(null);
    if (!file) return;
    const okType =
      file.type.includes("audio") ||
      /\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(file.name);
    if (!okType) {
      setAudioError(
        "That file type isn’t supported. Use MP3, M4A, WAV, OGG, AAC, or WebM. Your lyrics were kept.",
      );
      setAudioFile(null);
      setAudioName(null);
      return;
    }
    setAudioFile(file);
    setAudioName(file.name);
  }

  async function onCreate() {
    setFormError(null);
    if (!permissionAck) {
      setFormError("Confirm you have permission to use these recordings and lyrics.");
      return;
    }
    const built = lines.length ? lines : withLineIds(parsePlainLyrics(rawVi, rawEn));
    if (!built.length && !audioFile) {
      setFormError("Add lyrics and/or a supported audio file to continue.");
      return;
    }
    if (!built.length) {
      setFormError("Add Vietnamese lyrics (paste or .lrc) so you can sing along.");
      return;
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

      const workingLines = built;

      if (audioFile) {
        const result = await attachMyKaraokeAudio(song.id, audioFile);
        if ("error" in result) {
          setAudioError(result.error);
          setSavedSongId(song.id);
          return;
        }
        song = result.song;

        const needsAuto =
          autoTime &&
          (!hasTiming || !workingLines.some((l) => (l.words?.length ?? 0) > 0));
        if (needsAuto) {
          setBusyLabel("Auto-timing like catalog karaoke…");
          const align = await requestMyKaraokeAutoAlign({
            songId: song.id,
            title: song.title,
            audio: audioFile,
            audioFileName: audioFile.name,
            lyricsVi: workingLines.map((l) => l.textVi),
            lyricsEn: workingLines.map((l) => l.textEn),
            isolateVocals: false,
            model: "tiny",
          });
          if (align.ok) {
            // Keep any pasted English when align remaps lines. Translation waits for the song page.
            const glossByVi = new Map(
              workingLines.map((l) => [
                l.textVi,
                {
                  textEn: l.textEn,
                  wordGlosses: l.wordGlosses,
                  phraseGlosses: l.phraseGlosses,
                  translationSource: l.translationSource,
                },
              ]),
            );
            const merged = align.lines.map((l) => {
              const g = glossByVi.get(l.textVi);
              if (!g) return l;
              return {
                ...l,
                textEn: l.textEn || g.textEn,
                wordGlosses: l.wordGlosses?.length ? l.wordGlosses : g.wordGlosses,
                phraseGlosses: l.phraseGlosses?.length ? l.phraseGlosses : g.phraseGlosses,
                translationSource: l.textEn
                  ? l.translationSource
                  : g.translationSource || l.translationSource,
              };
            });
            song = upsertMyKaraokeSong({
              ...song,
              lines: merged,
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

      setSavedSongId(song.id);
    } catch {
      setFormError("Couldn’t save on this device. Check browser storage and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <div className="flex items-start justify-between gap-3">
        <BrandMark />
        <Link href="/sing/my" className="text-sm text-ink/45 underline-offset-2 hover:underline">
          My Karaoke
        </Link>
      </div>

      <h1 className="mt-6 font-display text-3xl text-ink">Upload song + lyrics</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/60">
        Pick audio and paste Vietnamese lyrics, import an LRC file, or search LRCLIB.
        The song stays on this device. After save you can translate the lyrics to English.
      </p>

      <label className="quiet-label mt-6 block" htmlFor="mk-title">
        Title
      </label>
      <input
        id="mk-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="ami-card mt-1 w-full px-4 py-3 text-ink"
        placeholder="Song title"
      />

      <label className="quiet-label mt-5 block">Audio (optional first — lyrics kept if it fails)</label>
      <input
        ref={audioRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/*,.mp3,.m4a,.wav,.ogg,.aac,.webm"
        className="hidden"
        onChange={(e) => onAudioPick(e.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        className="teacher-btn-secondary mt-2 w-full"
        onClick={() => audioRef.current?.click()}
      >
        {audioName ? `Audio: ${audioName}` : "Choose supported audio"}
      </button>
      {audioError ? <p className="mt-2 text-sm text-coral">{audioError}</p> : null}

      <label className="quiet-label mt-5 block" htmlFor="lrclib-q">
        Search LRCLIB
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="lrclib-q"
          value={lrclibQuery}
          onChange={(e) => setLrclibQuery(e.target.value)}
          className="ami-card min-w-0 flex-1 px-3 py-2 text-sm"
          placeholder="Song title or artist"
        />
        <button type="button" className="teacher-btn-secondary px-3" onClick={() => void onLrclibSearch()}>
          Search
        </button>
      </div>
      {lrclibNote ? <p className="mt-2 text-xs text-ink/50">{lrclibNote}</p> : null}
      {lrclibHits.length ? (
        <ul className="ami-card mt-2 space-y-1 px-3 py-2 text-sm">
          {lrclibHits.map((hit) => (
            <li key={hit.id}>
              <button
                type="button"
                className="w-full text-left text-ink"
                onClick={() => onLrclibPick(hit)}
              >
                {hit.trackName}
                {hit.artistName ? ` · ${hit.artistName}` : ""}
                {hit.syncedLyrics ? " · synced" : ""}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <label className="quiet-label mt-5 block">Vietnamese lyrics</label>
      <textarea
        value={rawVi}
        onChange={(e) => setRawVi(e.target.value)}
        rows={8}
        lang="vi"
        className="ami-card mt-1 w-full px-3 py-2 text-sm"
        placeholder={"Nhớ em nhiều\nNhớ em nhiều\n…"}
      />
      <label className="quiet-label mt-3 block">English (optional — paste/edit anytime)</label>
      <textarea
        value={rawEn}
        onChange={(e) => setRawEn(e.target.value)}
        rows={5}
        className="ami-card mt-1 w-full px-3 py-2 text-sm"
        placeholder="Optional English under each line"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="teacher-btn-secondary flex-1" onClick={rebuildPlain}>
          Build editable lines
        </button>
        <button
          type="button"
          className="teacher-btn-secondary flex-1"
          onClick={() => lyricsFileRef.current?.click()}
        >
          Import .lrc / text file
        </button>
      </div>
      <input
        ref={lyricsFileRef}
        type="file"
        accept=".lrc,.txt,text/plain"
        className="hidden"
        onChange={(e) => onLyricsFile(e.target.files?.[0] ?? null)}
      />
      {lyricsNote ? <p className="mt-2 text-xs text-ink/50">{lyricsNote}</p> : null}

      {lines.length ? (
        <ul className="ami-card mt-4 max-h-48 space-y-1 overflow-y-auto px-3 py-3 text-sm">
          {lines.map((l, i) => (
            <li key={l.id} className="flex gap-2">
              <span className="w-6 shrink-0 text-ink/35">{i + 1}</span>
              <span lang="vi" className="text-ink">
                {l.textVi}
              </span>
              {l.start != null ? (
                <span className="ml-auto shrink-0 text-[11px] text-ink/40">
                  {l.start.toFixed(1)}s
                </span>
              ) : null}
            </li>
          ))}
        </ul>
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
          Auto-time with audio (same alignment pipeline as catalog karaoke). Skip if you already have a
          word-timed .lrc, or turn off to mark Sync yourself.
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
          Use recordings and lyrics you have permission to use. Playback stays on this device. Auto-time
          may briefly send audio + lyrics to the app’s align service; copies are not kept as catalog
          masters.
        </span>
      </label>

      {formError ? <p className="mt-3 text-sm text-coral">{formError}</p> : null}

      {savedSongId ? (
        <div className="ami-card mt-5 px-4 py-4">
          <p className="font-medium text-ink">Would you like to translate this song?</p>
          <p className="mt-2 text-sm text-ink/65">
            Only your lyrics will be sent for translation. Your music stays on your device.
          </p>
          <button
            type="button"
            className="teacher-btn-primary mt-3 w-full"
            onClick={() => {
              rememberTranslateConsent(savedSongId);
              router.push(`/sing/my/${savedSongId}`);
            }}
          >
            ✨ Translate to English
          </button>
          <button
            type="button"
            className="teacher-btn-secondary mt-2 w-full"
            onClick={() => router.push(`/sing/my/${savedSongId}`)}
          >
            Continue without translation
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="teacher-btn-primary mt-5 w-full"
          disabled={busy}
          onClick={() => void onCreate()}
        >
          {busy ? busyLabel : "Save & open"}
        </button>
      )}
    </div>
  );
}
