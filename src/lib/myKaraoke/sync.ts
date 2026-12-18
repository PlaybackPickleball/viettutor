import type { MyKaraokeLine } from "./types";

export type SyncSnapshot = MyKaraokeLine[];

/** Mark the next unsynced (or sequential) line start at t; close previous end. */
export function markNextLineAt(
  lines: MyKaraokeLine[],
  nextIndex: number,
  t: number,
): { lines: MyKaraokeLine[]; nextIndex: number } {
  if (nextIndex < 0 || nextIndex >= lines.length) {
    return { lines, nextIndex };
  }
  const time = Math.max(0, t);
  const next = lines.map((l, i) => {
    if (i === nextIndex) {
      return { ...l, start: time, end: l.end != null && l.end > time ? l.end : time + 4 };
    }
    if (i === nextIndex - 1 && l.start != null) {
      return { ...l, end: Math.max((l.start as number) + 0.15, time) };
    }
    return l;
  });
  return { lines: next, nextIndex: Math.min(nextIndex + 1, lines.length) };
}

export function undoToSnapshot(
  _current: MyKaraokeLine[],
  snapshot: SyncSnapshot,
): MyKaraokeLine[] {
  return snapshot.map((l) => ({ ...l }));
}

export function editLineTimestamp(
  lines: MyKaraokeLine[],
  lineId: string,
  patch: { start?: number | null; end?: number | null },
): MyKaraokeLine[] {
  return lines.map((l) => {
    if (l.id !== lineId) return l;
    const start = patch.start !== undefined ? patch.start : l.start;
    let end = patch.end !== undefined ? patch.end : l.end;
    if (start != null && end != null && end < start + 0.1) end = start + 0.1;
    return { ...l, start, end };
  });
}

export function clearTiming(lines: MyKaraokeLine[]): MyKaraokeLine[] {
  return lines.map((l) => ({ ...l, start: null, end: null }));
}

export function nextUnsyncedIndex(lines: MyKaraokeLine[], from = 0): number {
  for (let i = from; i < lines.length; i++) {
    if (lines[i]!.start == null) return i;
  }
  return lines.length;
}
