"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { hasApprovedKaraoke } from "@/lib/karaoke/catalog";
import {
  isKaraokeHookTouched,
  listKaraokeCurriculumHooks,
} from "@/lib/journey/karaokeCurriculum";
import { formatLessonDuration, getSong, listCatalogSongs } from "@/lib/sing/catalog";
import {
  loadPracticeHistory,
  loadSavedSongIds,
  loadSingProgress,
  modeSlotCountForSong,
  modesCompletedDisplayCount,
} from "@/lib/sing/progress";
import { availabilityLabel, canPlayAudio } from "@/lib/sing/rights";
import { listMyKaraokeSongs } from "@/lib/myKaraoke/store";
import type {
  PracticeHistoryEntry,
  SingProgress,
  SingSong,
} from "@/lib/sing/types";
import type { MyKaraokeSongMeta } from "@/lib/myKaraoke/types";

/**
 * Library surface songs — keep only the few licensed / original demos.
 * Most karaoke comes from learner upload (My Karaoke), so we don’t browse a big catalog.
 */
const LIBRARY_SONG_IDS = [
  "xin-chao-moi-ngay",
  "ngay-mai-nguoi-ta-lay-chong",
  "hat-mua-vuong-van",
] as const;

/** Journey curriculum picks — rights-approved karaoke only; does not change Sing filters. */
function CurriculumHooks({ progress }: { progress: Record<string, SingProgress> }) {
  const hooks = useMemo(
    () =>
      listKaraokeCurriculumHooks().filter((h) =>
        (LIBRARY_SONG_IDS as readonly string[]).includes(h.songId),
      ),
    [],
  );
  if (hooks.length === 0) return null;
  return (
    <section className="ami-card mt-6 px-4 py-4" aria-label="Journey curriculum karaoke">
      <p className="quiet-label">From your journey</p>
      <p className="mt-1 font-display text-xl text-ink">Curriculum karaoke</p>
      <p className="mt-1 text-sm text-ink/55">
        A few rights-approved songs mapped to Learn units. Existing Sing modes stay the same.
      </p>
      <ul className="mt-3 space-y-2">
        {hooks.map((hook) => {
          const touched =
            (progress[hook.songId]?.modesCompleted?.length ?? 0) > 0 ||
            isKaraokeHookTouched(hook.songId);
          return (
            <li key={hook.id}>
              <Link
                href={hook.href}
                className={`flex items-start justify-between gap-3 rounded-2xl px-3 py-2.5 text-sm ring-1 ${
                  touched
                    ? "bg-coral/10 ring-coral/25"
                    : "bg-soft ring-transparent hover:bg-paper"
                }`}
              >
                <span>
                  <span className="font-medium text-ink" lang="vi">
                    {hook.titleVi}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-ink/45">
                    {hook.focusEn}
                    {hook.source === "licensed" ? " · licensed" : " · original"}
                    {touched ? " · stamped" : ""}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] text-coral">Open</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/learn" className="mt-3 inline-block text-xs text-coral underline-offset-2 hover:underline">
        See Unit 7 on Learn
      </Link>
    </section>
  );
}

function SongCard({
  song,
  progress,
  saved,
}: {
  song: SingSong;
  progress?: SingProgress;
  saved?: boolean;
}) {
  const karaoke = hasApprovedKaraoke(song.id);
  const ready = canPlayAudio(song) || karaoke;
  const href = `/sing/${song.id}`;
  return (
    <li>
      <Link href={href} className="ami-card block px-4 py-4 transition hover:bg-paper">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="quiet-label">
              {song.difficulty} · {song.vocalType} · {song.category}
              {karaoke ? " · karaoke" : ""}
            </p>
            <p className="mt-1 font-display text-xl text-ink" lang="vi">
              {song.title}
            </p>
            <p className="text-sm text-ink/55">
              {song.artist}
              {song.songwriter ? ` · ${song.songwriter}` : ""}
            </p>
            <p className="mt-2 text-sm text-ink/60">{song.summary}</p>
            <p className="mt-2 text-xs text-ink/40">
              {formatLessonDuration(song)}
              {saved ? " · Saved" : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs ${
                ready ? "bg-coral/15 text-coral" : "bg-soft text-ink/50"
              }`}
            >
              {karaoke ? "Karaoke ready" : availabilityLabel(song)}
            </span>
            {progress?.modesCompleted?.length ? (
              <span className="text-[11px] text-ink/40">
                {modesCompletedDisplayCount(song.id, progress)}/
                {modeSlotCountForSong(song.id)} modes
              </span>
            ) : null}
            {karaoke ? (
              <span className="text-[11px] text-ink/40">Learn · Sing · Practice</span>
            ) : song.rights.status === "approved" ? (
              <span className="text-[11px] text-ink/40">Listen · Sing · Speak</span>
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
            className="flex items-center justify-between rounded-2xl bg-soft px-3 py-2.5 text-sm"
          >
            <span lang="vi" className="font-medium text-ink">
              {s.title}
            </span>
            <span className="text-[11px] text-ink/40">
              {s.hasTiming ? "Synced" : "Untimed"}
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

  const continueSongs = licensed.filter((s) => progress[s.id]?.modesCompleted?.length);
  const historyLicensed = history.filter((h) =>
    (LIBRARY_SONG_IDS as readonly string[]).includes(h.songId),
  );

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <div className="flex items-start justify-between gap-3">
        <BrandMark />
        <Link href="/sing/admin" className="text-sm text-ink/45 underline-offset-2 hover:underline">
          Admin
        </Link>
      </div>

      <h1 className="mt-6 font-display text-3xl text-ink">
        ÁMi Karaoke | Sing Your Way Into Vietnamese
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/60">
        Upload your own song and lyrics for a private sing-along, or open one of the few licensed
        tracks. Most learning songs come from your device — nothing you import is uploaded or
        published.
      </p>

      <section className="ami-card mt-6 px-4 py-5" aria-label="Create karaoke">
        <p className="quiet-label">Primary path</p>
        <p className="mt-1 font-display text-2xl text-ink">Create karaoke</p>
        <p className="mt-2 text-sm text-ink/60">
          Choose audio you have permission to use, paste lyrics or a timed .lrc, sync by tapping Next
          Line, then sing along with English under the lines and tap-to-hear practice.
        </p>
        <Link
          href="/sing/my/new"
          className="teacher-btn-primary mt-4 inline-flex w-full justify-center"
        >
          Upload song + lyrics
        </Link>
        <Link
          href="/sing/my"
          className="mt-3 block text-center text-sm text-coral underline-offset-2 hover:underline"
        >
          Open My Karaoke ({mySongs.length})
        </Link>
        <MySongsPreview songs={mySongs} />
      </section>

      <CurriculumHooks progress={progress} />

      {continueSongs.length ? (
        <section className="mt-8">
          <h2 className="font-display text-xl text-ink">Continue Learning</h2>
          <ul className="mt-3 space-y-3">
            {continueSongs.map((song) => (
              <SongCard
                key={song.id}
                song={song}
                progress={progress[song.id]}
                saved={savedIds.includes(song.id)}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="font-display text-xl text-ink">Licensed songs</h2>
        <p className="mt-1 text-sm text-ink/55">
          A small set we can serve with rights clearance. Everything else starts from Create karaoke.
        </p>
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

      <section className="mt-8">
        <h2 className="font-display text-xl text-ink">Practice History</h2>
        {historyLicensed.length === 0 ? (
          <p className="mt-2 text-sm text-ink/45">Practice a licensed song to see history here.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {historyLicensed.slice(0, 8).map((h) => (
              <li key={h.id} className="text-sm text-ink/60">
                <Link href={`/sing/${h.songId}`} className="text-coral underline-offset-2 hover:underline">
                  {h.songTitle}
                </Link>
                {" · "}
                {h.mode} · {new Date(h.at).toLocaleString("en-GB", { timeZone: "Asia/Saigon" })}{" "}
                (Asia/Saigon)
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-8 text-xs leading-relaxed text-ink/40">
        My Karaoke audio and lyrics stay in this browser. Licensed masters use the server asset gate.
        Deepgram stays off. Singing pitch is never a pronunciation score.
      </p>

      <Link href="/" className="teacher-btn-secondary mt-6 w-full text-center">
        Back home
      </Link>
    </div>
  );
}
