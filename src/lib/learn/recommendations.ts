/**
 * Two separate suggestions for today: the learner's next lesson and a song.
 * They are independent links, so no screen should call them a session.
 */

import { needsHomePathChooser, resolveHomePrimary } from "@/lib/experience/resume";
import type { KeyValueStore } from "@/lib/experience/store";
import { nextUntouchedKaraokeHook } from "@/lib/journey/karaokeCurriculum";

export type Recommendation = {
  id: "lesson" | "song";
  titleEn: string;
  detailEn: string;
  href: string;
};

export function todaysRecommendations(store: KeyValueStore): Recommendation[] {
  const items: Recommendation[] = [];
  if (!needsHomePathChooser(store)) {
    const next = resolveHomePrimary(store);
    items.push({
      id: "lesson",
      titleEn: next.lessonTitle,
      detailEn: `Your next lesson · about ${next.minutesLeft} min`,
      href: next.href,
    });
  }
  const song = nextUntouchedKaraokeHook();
  if (song) {
    items.push({
      id: "song",
      titleEn: song.titleVi,
      detailEn: "A song to follow along with",
      href: song.href,
    });
  }
  return items;
}
