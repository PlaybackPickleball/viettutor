/**
 * My Karaoke metadata in localStorage; audio blobs in IndexedDB via localMedia.
 * Never uploaded. Delete Song clears both.
 */

import {
  deleteLocalMp3,
  getLocalMp3,
  probeAudioDuration,
  saveLocalMp3,
  type LocalMp3Record,
} from "@/lib/sing/localMedia";
import { songHasTiming } from "./lyrics";
import type { MyKaraokeLine, MyKaraokeSongMeta } from "./types";
import { isMyKaraokeId, newMyKaraokeId } from "./types";

const META_KEY = "ami-lingua.my-karaoke.v1";

function loadAll(): Record<string, MyKaraokeSongMeta> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(META_KEY) || "{}") as Record<
      string,
      MyKaraokeSongMeta
    >;
  } catch {
    return {};
  }
}

function saveAll(all: Record<string, MyKaraokeSongMeta>) {
  localStorage.setItem(META_KEY, JSON.stringify(all));
}

export function listMyKaraokeSongs(): MyKaraokeSongMeta[] {
  return Object.values(loadAll()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function getMyKaraokeSong(id: string): MyKaraokeSongMeta | null {
  if (!isMyKaraokeId(id)) return null;
  return loadAll()[id] ?? null;
}

export function upsertMyKaraokeSong(
  song: MyKaraokeSongMeta,
): MyKaraokeSongMeta {
  const all = loadAll();
  const next: MyKaraokeSongMeta = {
    ...song,
    hasTiming: songHasTiming(song.lines),
    updatedAt: new Date().toISOString(),
  };
  all[song.id] = next;
  saveAll(all);
  return next;
}

export function createMyKaraokeDraft(title = "Untitled karaoke"): MyKaraokeSongMeta {
  const now = new Date().toISOString();
  const song: MyKaraokeSongMeta = {
    id: newMyKaraokeId(),
    title: title.trim() || "Untitled karaoke",
    createdAt: now,
    updatedAt: now,
    audioFileName: null,
    audioMime: null,
    durationSec: 0,
    byteSize: 0,
    permissionAck: false,
    lines: [],
    hasTiming: false,
  };
  return upsertMyKaraokeSong(song);
}

export function updateMyKaraokeLines(
  id: string,
  lines: MyKaraokeLine[],
): MyKaraokeSongMeta | null {
  const song = getMyKaraokeSong(id);
  if (!song) return null;
  return upsertMyKaraokeSong({ ...song, lines });
}

export function updateMyKaraokeTitle(
  id: string,
  title: string,
): MyKaraokeSongMeta | null {
  const song = getMyKaraokeSong(id);
  if (!song) return null;
  return upsertMyKaraokeSong({
    ...song,
    title: title.trim() || song.title,
  });
}

export async function attachMyKaraokeAudio(
  id: string,
  file: File,
): Promise<{ song: MyKaraokeSongMeta; record: LocalMp3Record } | { error: string }> {
  const song = getMyKaraokeSong(id);
  if (!song) return { error: "Song not found on this device." };

  const okType =
    file.type.includes("audio") ||
    /\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(file.name);
  if (!okType) {
    return {
      error:
        "That file type isn’t supported. Use MP3, M4A, WAV, OGG, AAC, or WebM. Your lyrics were kept.",
    };
  }

  try {
    const durationSec = await probeAudioDuration(file);
    if (!(durationSec > 0)) {
      return {
        error:
          "That file couldn’t be decoded as audio on this device. Use a real MP3, M4A, or WAV. Your lyrics were kept.",
      };
    }
    const record = await saveLocalMp3(id, file, durationSec);
    const next = upsertMyKaraokeSong({
      ...song,
      audioFileName: record.fileName,
      audioMime: record.mimeType,
      durationSec: record.durationSec || song.durationSec,
      byteSize: record.byteSize,
    });
    return { song: next, record };
  } catch {
    return {
      error:
        "Couldn’t save audio on this device (storage may be full or blocked). Your lyrics were kept.",
    };
  }
}

export async function loadMyKaraokeAudio(
  id: string,
): Promise<LocalMp3Record | null> {
  return getLocalMp3(id);
}

/** Clears metadata + IndexedDB audio for this song. */
export async function deleteMyKaraokeSong(id: string): Promise<void> {
  const all = loadAll();
  delete all[id];
  saveAll(all);
  try {
    await deleteLocalMp3(id);
  } catch {
    /* meta already cleared */
  }
}

export function setPermissionAck(id: string, ack: boolean): MyKaraokeSongMeta | null {
  const song = getMyKaraokeSong(id);
  if (!song) return null;
  return upsertMyKaraokeSong({ ...song, permissionAck: ack });
}
