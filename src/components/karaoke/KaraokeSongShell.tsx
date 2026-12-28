"use client";

import { useState } from "react";
import { LessonHeader } from "@/components/lesson/LessonHeader";
import { BilingualKaraokePlayer } from "@/components/karaoke/BilingualKaraokePlayer";
import { LearnTheLyrics } from "@/components/karaoke/LearnTheLyrics";
import type { KaraokeSong } from "@/lib/karaoke/types";
import { getLearnLyricsProgress } from "@/lib/sing/learnLyrics/progress";

type Surface = "sing" | "learn";

type Props = {
  song: KaraokeSong;
};

/**
 * Top-level Sing | Learn switch for approved karaoke songs.
 * Learn uses real lyric lines only — never invents lyrics.
 */
export function KaraokeSongShell({ song }: Props) {
  const [surface, setSurface] = useState<Surface>(() => {
    if (typeof window === "undefined") return "sing";
    const p = getLearnLyricsProgress(song.id);
    return p.lastLineId || p.completedLineIds.length ? "learn" : "sing";
  });
  const [singSeekSec, setSingSeekSec] = useState<number | null>(null);
  const [singSeekNonce, setSingSeekNonce] = useState(0);

  function returnToSing(audioSec: number) {
    setSingSeekSec(audioSec);
    setSingSeekNonce((n) => n + 1);
    setSurface("sing");
  }

  return (
    <div className="studio-shell animate-riseIn">
      <LessonHeader backHref="/sing" backLabel="Karaoke" title={song.title} titleVi={song.artist} />

      <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Sing or learn">
        <button
          type="button"
          role="tab"
          aria-selected={surface === "sing"}
          className={`rounded-2xl px-3 py-3 text-sm font-medium ${
            surface === "sing" ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink/75"
          }`}
          onClick={() => setSurface("sing")}
        >
          Sing
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={surface === "learn"}
          className={`rounded-2xl px-3 py-3 text-sm font-medium ${
            surface === "learn" ? "bg-coral-soft font-semibold text-coral-ink" : "bg-soft text-ink/75"
          }`}
          onClick={() => setSurface("learn")}
        >
          Learn
        </button>
      </div>
      <p className="mt-2 text-xs text-ink/75">
        {surface === "sing" ? "Follow the words and sing along." : "Go through the song one line at a time."}
      </p>

      {surface === "sing" ? (
        <BilingualKaraokePlayer song={song} initialSeekSec={singSeekSec} seekNonce={singSeekNonce} />
      ) : (
        <LearnTheLyrics song={song} onReturnToSing={returnToSing} />
      )}
    </div>
  );
}
