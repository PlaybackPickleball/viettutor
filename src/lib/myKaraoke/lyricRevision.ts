import type { MyKaraokeLine } from "./types";

/** Stable fingerprint of lyric identity + Vietnamese text. Timing-only edits keep translations. */
export function lyricRevisionOf(lines: Pick<MyKaraokeLine, "id" | "textVi">[]): string {
  const payload = lines
    .map((l) => `${l.id}\t${l.textVi.normalize("NFC")}`)
    .join("\n");
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `lr-${(hash >>> 0).toString(16)}-${lines.length}`;
}

export function lineTextChanged(
  prev: Pick<MyKaraokeLine, "textVi"> | undefined,
  next: Pick<MyKaraokeLine, "textVi">,
): boolean {
  if (!prev) return true;
  return prev.textVi.normalize("NFC") !== next.textVi.normalize("NFC");
}
