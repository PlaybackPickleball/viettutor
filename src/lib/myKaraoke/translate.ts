/**
 * My Karaoke EN assist — paste/edit always works.
 * Auto-translate: local lesson lexicon for everyone.
 * Paid OpenAI assist is NOT verified for signed-out users (API returns local_only / 401).
 * We never call the network auto path for anonymous karaoke; we only use local lexicon
 * and label machine hits clearly. Karaoke is never blocked when translate is unavailable.
 */

import { lookupLocal } from "@/lib/quickTranslate";
import type { MyKaraokeLine, MyKaraokeTranslationSource } from "./types";

export type LineTranslateResult = {
  textEn: string;
  source: MyKaraokeTranslationSource;
  message?: string;
};

export function translateLineLocally(textVi: string): LineTranslateResult {
  const q = textVi.trim();
  if (!q) return { textEn: "", source: "none" };
  const hit = lookupLocal({ text: q, direction: "vi_to_en", context: "neutral" });
  if (hit.ok && hit.translation) {
    return {
      textEn: hit.translation,
      source: "machine",
      message: "From the local lesson dictionary (machine label).",
    };
  }
  return {
    textEn: "",
    source: "none",
    message:
      "No automatic translation for this line. Paste English yourself — karaoke still works. Server auto-translate isn’t available for signed-out My Karaoke.",
  };
}

export function applyLocalTranslateToEmpty(
  lines: MyKaraokeLine[],
): { lines: MyKaraokeLine[]; filled: number; skipped: number } {
  let filled = 0;
  let skipped = 0;
  const next = lines.map((l) => {
    if (l.textEn.trim()) return l;
    const r = translateLineLocally(l.textVi);
    if (r.source === "machine" && r.textEn) {
      filled += 1;
      return { ...l, textEn: r.textEn, translationSource: "machine" as const };
    }
    skipped += 1;
    return l;
  });
  return { lines: next, filled, skipped };
}
