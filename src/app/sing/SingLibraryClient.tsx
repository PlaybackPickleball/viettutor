"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/nav/AppHeader";
import { hasApprovedKaraoke } from "@/lib/karaoke/catalog";
import { formatLessonDuration, getSong, listCatalogSongs } from "@/lib/sing/catalog";
import {
  loadPracticeHistory,
  loadSavedSongIds,
  loadSingProgress,
  modeSlotCountForSong,
  modesCompletedDisplayCount,
} from "@/lib/sing/progress";
import { canPlayAudio } from "@/lib/sing/rights";
import { listMyKaraokeSongs } from "@/lib/myKaraoke/store";
import type { PracticeHistoryEntry, SingProgress, SingSong } from "@/lib/sing/types";
import type { MyKaraokeSongMeta } from "@/lib/myKaraoke/types";

/** Songs shown to learners. Most karaoke comes from their own uploads. */
const LIBRARY_SONG_IDS = ["ngay-mai-nguoi-ta-lay-chong", "hat-mua-vuong-van"] as const;

function SongCard({ song, progress, saved }: { song: SingSong; progress?: SingProgress; saved?: boolean }) {
  const karaoke = hasApprovedKaraoke(song.id);
  const ready = canPlayAudio(song) || karaoke;
  const href = `/sing/${song.id}`;
  return (
    <li>
      <Link href={href} className="ami-card block px-4 py-4 transition hover:bg-paper">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-xl text-ink" lang="vi">
              {song.title}
            </p>
            <p className="text-sm text-ink/75">
              {song.artist}
              {song.songwriter ? ` · ${song.songwriter}` : ""}
            </p>
            <p className="mt-2 text-sm text-ink/75">{song.summary}</p>
            <p className="mt-2 text-xs text-ink/75">
              {formatLessonDuration(song)}
              {saved ? " · Saved" : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs ${
                ready ? "bg-coral/15 text-coral-ink" : "bg-soft text-ink/75"
              }`}
            >
              {ready ? "Ready to sing" : "Needs your audio file"}
            </span>
            {progress?.modesCompleted?.length ? (
              <span className="text-xs text-ink/75">
                {modesCompletedDisplayCount(song.id, progress)} of {modeSlotCountForSong(song.id)} ways
                practiced
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </li>
  );
}

function MySongsPreview({ songs }: { songs: MyKaraokeSongMeta[] }) {
  if (!songs.length) return null;
  return (
    <ul className="mt-3 space-y-2">
      {songs.slice(0, 4).map((s) => (
        <li key={s.id}>
          <Link
            href={`/sing/my/${s.id}`}
            className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-soft px-3 py-2.5 text-sm"
          >
            <span lang="vi" className="font-medium text-ink">
              {s.title}
            </span>
            <span className="text-xs text-ink/75">
              {s.hasTiming ? "Ready to sing" : "Words not matched yet"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SingLibraryClient() {
  const [progress, setProgress] = useState<Record<string, SingProgress>>({});
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [history, setHistory] = useState<PracticeHistoryEntry[]>([]);
  const [mySongs, setMySongs] = useState<MyKaraokeSongMeta[]>([]);

  useEffect(() => {
    setProgress(loadSingProgress());
    setSavedIds(loadSavedSongIds());
    setHistory(loadPracticeHistory());
    setMySongs(listMyKaraokeSongs());
  }, []);

  const licensed = useMemo(() => {
    const fromCatalog = listCatalogSongs().filter((s) =>
      (LIBRARY_SONG_IDS as readonly string[]).includes(s.id),
    );
    // Preserve display order from LIBRARY_SONG_IDS
    return LIBRARY_SONG_IDS.map((id) => fromCatalog.find((s) => s.id === id) ?? getSong(id)).filter(
      (s): s is SingSong => Boolean(s),
    );
  }, []);

  const historyLicensed = history.filter((h) => (LIBRARY_SONG_IDS as readonly string[]).includes(h.songId));

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <AppHeader title="Karaoke" titleVi="Hát theo lời" />

      <section className="ami-card px-4 py-5" aria-label="Your songs">
        <h2 className="font-display text-2xl text-ink">Sing your own song</h2>
        <p className="mt-1 text-ink/80">
          Add a song you own and its lyrics, then follow along in Vietnamese and English.
        </p>
        <Link href="/sing/my/new" className="teacher-btn-primary mt-4 w-full text-center">
          Add a song
        </Link>
        <MySongsPreview songs={mySongs} />
        {mySongs.length > 0 ? (
          <Link href="/sing/my" className="text-link mt-1 w-full">
            See all my songs ({mySongs.length})
          </Link>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-xl text-ink">Songs to try</h2>
        <ul className="mt-3 space-y-3">
          {licensed.map((song) => (
            <SongCard
              key={song.id}
              song={song}
              progress={progress[song.id]}
              saved={savedIds.includes(song.id)}
            />
          ))}
        </ul>
      </section>

      {historyLicensed.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-display text-xl text-ink">Recently practiced</h2>
          <ul className="mt-2">
            {historyLicensed.slice(0, 8).map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 text-sm text-ink/75">
                <Link href={`/sing/${h.songId}`} className="text-link" lang="vi">
                  {h.songTitle}
                </Link>
                <span>{new Date(h.at).toLocaleDateString("en", { month: "short", day: "numeric" })}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
