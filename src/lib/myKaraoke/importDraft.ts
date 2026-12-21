/** Keep the import form and audio on this device when the learner opens a lyrics site. */

import { deleteLocalMp3, getLocalMp3, saveLocalMp3 } from "@/lib/sing/localMedia";
import type { MyKaraokeLine } from "./types";

const DRAFT_KEY = "ami-lingua.my-karaoke-import-draft.v1";
export const IMPORT_DRAFT_AUDIO_ID = "my-import-draft";

export type MyKaraokeImportDraft = {
  title: string;
  artist: string;
  album: string;
  rawVi: string;
  rawEn: string;
  lines: MyKaraokeLine[];
  hasTiming: boolean;
  permissionAck: boolean;
  autoTime: boolean;
  audioName: string | null;
  durationSec: number;
  lyricsReady: boolean;
};

export function readImportDraft(): MyKaraokeImportDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MyKaraokeImportDraft;
  } catch {
    return null;
  }
}

export function writeImportDraft(draft: MyKaraokeImportDraft): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearImportDraft(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(DRAFT_KEY);
}

export async function saveImportDraftAudio(file: File, durationSec: number): Promise<void> {
  await saveLocalMp3(IMPORT_DRAFT_AUDIO_ID, file, durationSec);
}

export async function loadImportDraftAudio(): Promise<File | null> {
  const rec = await getLocalMp3(IMPORT_DRAFT_AUDIO_ID);
  if (!rec) return null;
  return new File([rec.blob], rec.fileName, { type: rec.mimeType || "audio/mpeg" });
}

export async function clearImportDraftAudio(): Promise<void> {
  try {
    await deleteLocalMp3(IMPORT_DRAFT_AUDIO_ID);
  } catch {
    /* draft already gone */
  }
}
