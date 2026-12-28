"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/nav/AppHeader";
import { HeroArt } from "@/components/ui/HeroArt";
import { Icon } from "@/components/ui/Icon";
import { LinkRow, RowList } from "@/components/ui/ListRow";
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

/** Artist, length, and what the learner has done with it so far. */
function songDetail(song: SingSong, progress: SingProgress | undefined, saved: boolean): string {
  const practiced = progress?.modesCompleted?.length
    ? `${modesCompletedDisplayCount(song.id, progress)} of ${modeSlotCountForSong(song.id)} ways practiced`
    : null;
  const ready = canPlayAudio(song) || hasApprovedKaraoke(song.id);
  return [
    song.artist,
    formatLessonDuration(song),
    practiced,
    saved && "Saved",
    !ready && "Needs your audio file",
  ]
    .filter(Boolean)
    .join(" · ");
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

  const [featured, ...others] = licensed;
  const detail = (song: SingSong) => songDetail(song, progress[song.id], savedIds.includes(song.id));

  return (
    <div className="studio-shell animate-riseIn">
      <AppHeader title="Karaoke" intro="Sing your way into Vietnamese." />
      <HeroArt scene="karaoke" />

      {featured ? (
        <section className="mt-5">
          <h2 className="font-display text-base text-ink">Song to try</h2>
          <Link
            href={`/sing/${featured.id}`}
            className="ami-card mt-2 flex items-center gap-3 px-3.5 py-3 hover:bg-soft/60"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-coral text-white shadow-action">
              <Icon name="play" size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink" lang="vi">
                {featured.title}
              </span>
              <span className="block text-sm text-ink/75">{detail(featured)}</span>
            </span>
            <Icon name="right" size={18} className="text-ink/60" />
          </Link>
        </section>
      ) : null}

      <section className="mt-5" aria-label="Your songs">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base text-ink">Your songs</h2>
          {mySongs.length > 0 ? (
            <Link href="/sing/my" className="text-link">
              See all ({mySongs.length})
            </Link>
          ) : null}
        </div>
        {mySongs.length > 0 ? (
          <RowList className="mb-2.5">
            {mySongs.slice(0, 4).map((s) => (
              <LinkRow
                key={s.id}
                href={`/sing/my/${s.id}`}
                icon="music"
                title={s.title}
                detail={s.hasTiming ? "Ready to sing" : "Words not matched yet"}
              />
            ))}
          </RowList>
        ) : (
          <p className="mb-2.5 mt-1 text-sm text-ink/75">
            Add a song you own and its lyrics, then follow along in Vietnamese and English.
          </p>
        )}
        <Link href="/sing/my/new" className="teacher-btn-secondary w-full">
          <Icon name="upload" size={19} />
          Add a song
        </Link>
      </section>

      {others.length > 0 ? (
        <section className="mt-5">
          <h2 className="font-display text-base text-ink">More songs</h2>
          <RowList className="mt-2">
            {others.map((song) => (
              <LinkRow
                key={song.id}
                href={`/sing/${song.id}`}
                icon="music"
                title={song.title}
                detail={detail(song)}
              />
            ))}
          </RowList>
        </section>
      ) : null}

      {historyLicensed.length > 0 ? (
        <section className="mt-5">
          <h2 className="font-display text-base text-ink">Recently practiced</h2>
          <RowList className="mt-2">
            {historyLicensed.slice(0, 8).map((h) => (
              <LinkRow
                key={h.id}
                href={`/sing/${h.songId}`}
                icon="clock"
                title={h.songTitle}
                detail={new Date(h.at).toLocaleDateString("en", { month: "short", day: "numeric" })}
              />
            ))}
          </RowList>
        </section>
      ) : null}
    </div>
  );
}
