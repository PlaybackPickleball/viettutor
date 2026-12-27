"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { deleteMyKaraokeSong, listMyKaraokeSongs } from "@/lib/myKaraoke/store";
import type { MyKaraokeSongMeta } from "@/lib/myKaraoke/types";

export function MyKaraokeLibraryClient() {
  const [songs, setSongs] = useState<MyKaraokeSongMeta[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  function refresh() {
    setSongs(listMyKaraokeSongs());
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onDelete(id: string) {
    if (!window.confirm("Delete this song from this device? Audio and lyrics will be cleared.")) {
      return;
    }
    setBusyId(id);
    try {
      await deleteMyKaraokeSong(id);
      refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="studio-shell scene-wash animate-riseIn">
      <LessonHeader backHref="/sing" backLabel="Karaoke" title="My songs" />
      <p className="text-ink/80">Your songs and lyrics are saved on this device.</p>

      <Link href="/sing/my/new" className="teacher-btn-primary mt-6 inline-flex w-full justify-center">
        Add a song
      </Link>

      {songs.length === 0 ? (
        <p className="ami-card mt-6 px-4 py-5 text-sm text-ink/75">
          No songs yet. Add a song you own and paste its lyrics.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {songs.map((s) => (
            <li key={s.id} className="ami-card px-4 py-4">
              <Link href={`/sing/my/${s.id}`} className="block">
                <p className="quiet-label">
                  {s.hasTiming ? "Ready to sing" : "Words not matched yet"}
                  {s.audioFileName ? "" : " · no audio yet"}
                </p>
                <p className="mt-1 font-display text-xl text-ink" lang="vi">
                  {s.title}
                </p>
                <p className="mt-1 text-xs text-ink/75">
                  {s.lines.length} lines
                  {s.durationSec ? ` · ${Math.round(s.durationSec)}s` : ""}
                </p>
              </Link>
              <button
                type="button"
                className="mt-3 text-sm text-coral-ink underline-offset-2 hover:underline"
                disabled={busyId === s.id}
                onClick={() => void onDelete(s.id)}
              >
                {busyId === s.id ? "Deleting…" : "Delete Song"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
