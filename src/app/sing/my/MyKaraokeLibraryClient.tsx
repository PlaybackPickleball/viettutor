"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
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
      <div className="flex items-start justify-between gap-3">
        <BrandMark />
        <Link href="/sing" className="text-sm text-ink/75 underline-offset-2 hover:underline">
          Karaoke library
        </Link>
      </div>

      <h1 className="mt-6 font-display text-3xl text-ink">My Karaoke</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/75">
        Turn your own Vietnamese audio and lyrics into a private sing-along with English under the
        lines and spoken word practice. Everything stays on this device — no upload, no public
        library.
      </p>

      <Link href="/sing/my/new" className="teacher-btn-primary mt-6 inline-flex w-full justify-center">
        Create karaoke
      </Link>

      {songs.length === 0 ? (
        <p className="ami-card mt-6 px-4 py-5 text-sm text-ink/75">
          No private songs yet. Import audio you have permission to use, paste lyrics, then sync by
          tapping Next Line while the song plays.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {songs.map((s) => (
            <li key={s.id} className="ami-card px-4 py-4">
              <Link href={`/sing/my/${s.id}`} className="block">
                <p className="quiet-label">
                  {s.hasTiming ? "Synced" : "Untimed"}
                  {s.audioFileName ? " · audio on device" : " · lyrics only"}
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
