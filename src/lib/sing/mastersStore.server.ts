import { promises as fs } from "fs";
import path from "path";
import { sql } from "@/lib/db";
import { parseSafeSongId } from "@/lib/karaoke/safeId";
import { resolveUnderRoot } from "@/lib/karaoke/store";
import type { SingSong } from "./types";
import { isPublicSingAssetPath } from "./masters";

export type MasterAudio = {
  bytes: Buffer;
  contentType: string;
  filename: string;
  source: "db" | "local";
};

const AUDIO_EXT = ["mp3", "wav", "m4a", "ogg"] as const;

/** Gitignored local dirs — present on dev VMs, never packed for publish. */
export const MASTERS_DIR = path.join(
  /* turbopackIgnore: true */ process.cwd(),
  "data",
  "sing",
  "masters",
);

const PRIVATE_MASTERS_DIR = path.join(
  /* turbopackIgnore: true */ process.cwd(),
  "private-media",
  "ami-sing",
  "masters",
);

/** Licensed masters packed with the app. Stream route only — never a public URL. */
const BUNDLED_MASTERS_DIR = path.join(
  /* turbopackIgnore: true */ process.cwd(),
  "data",
  "sing",
  "bundled-masters",
);

function contentTypeFor(ext: string): string {
  if (ext === "wav") return "audio/wav";
  if (ext === "m4a") return "audio/mp4";
  if (ext === "ogg") return "audio/ogg";
  return "audio/mpeg";
}

function filenameFromAudioUrl(audioUrl: string | undefined): string | null {
  if (!audioUrl) return null;
  if (audioUrl.startsWith("master:")) {
    const name = audioUrl.slice("master:".length);
    return name.includes("/") || name.includes("..") ? null : name;
  }
  if (isPublicSingAssetPath(audioUrl)) {
    const base = audioUrl.split("?")[0]?.split("/").pop() ?? "";
    return base.includes("..") ? null : base || null;
  }
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp3|wav|m4a|ogg)$/i.test(audioUrl)) {
    return audioUrl;
  }
  return null;
}

function candidateFilenames(song: Pick<SingSong, "id" | "audioUrl">): string[] {
  const songId = parseSafeSongId(song.id);
  if (!songId) return [];
  const candidates: string[] = [];
  const fromUrl = filenameFromAudioUrl(song.audioUrl);
  if (fromUrl) candidates.push(fromUrl);
  for (const ext of AUDIO_EXT) {
    candidates.push(`${songId}.${ext}`);
  }
  return [...new Set(candidates)].filter((name) =>
    /^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp3|wav|m4a|ogg)$/i.test(name),
  );
}

async function readLocalMaster(
  song: Pick<SingSong, "id" | "audioUrl">,
): Promise<MasterAudio | null> {
  for (const root of [PRIVATE_MASTERS_DIR, MASTERS_DIR, BUNDLED_MASTERS_DIR]) {
    for (const name of candidateFilenames(song)) {
      try {
        const absolutePath = resolveUnderRoot(root, name);
        const bytes = await fs.readFile(absolutePath);
        const ext = name.split(".").pop()!.toLowerCase();
        return {
          bytes,
          contentType: contentTypeFor(ext),
          filename: name,
          source: "local",
        };
      } catch {
        // try next
      }
    }
  }
  return null;
}

async function readDbMaster(songId: string): Promise<MasterAudio | null> {
  const id = parseSafeSongId(songId);
  if (!id) return null;
  try {
    const rows = await sql<{
      filename: string;
      content_type: string;
      bytes: Buffer | Uint8Array | string;
    }>("select filename, content_type, bytes from sing_masters where song_id = $1", [id]);
    const row = rows[0];
    if (!row) return null;
    const bytes = Buffer.isBuffer(row.bytes)
      ? row.bytes
      : typeof row.bytes === "string"
        ? Buffer.from(row.bytes, "base64")
        : Buffer.from(row.bytes);
    return {
      bytes,
      contentType: row.content_type,
      filename: row.filename,
      source: "db",
    };
  } catch {
    return null;
  }
}

export async function upsertMasterAudio(input: {
  songId: string;
  filename: string;
  contentType: string;
  bytes: Buffer;
}): Promise<void> {
  const songId = parseSafeSongId(input.songId);
  if (!songId) throw new Error("invalid_song_id");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp3|wav|m4a|ogg)$/i.test(input.filename)) {
    throw new Error("invalid_filename");
  }
  await sql(
    `insert into sing_masters (song_id, filename, content_type, bytes, byte_length, updated_at)
     values ($1, $2, $3, $4, $5, now())
     on conflict (song_id) do update set
       filename = excluded.filename,
       content_type = excluded.content_type,
       bytes = excluded.bytes,
       byte_length = excluded.byte_length,
       updated_at = now()`,
    [songId, input.filename, input.contentType, input.bytes, input.bytes.length],
  );
}

/** Prefer DB (durable on published app), then private-media, gitignored masters, then bundled masters. */
export async function resolveMasterAudio(
  song: Pick<SingSong, "id" | "audioUrl">,
): Promise<MasterAudio | null> {
  const songId = parseSafeSongId(song.id);
  if (!songId) return null;

  const fromDb = await readDbMaster(songId);
  if (fromDb) return fromDb;

  const fromLocal = await readLocalMaster(song);
  if (fromLocal) {
    // Best-effort promote into DB when local disk has the master (dev VM / seed-local).
    try {
      await upsertMasterAudio({
        songId,
        filename: fromLocal.filename,
        contentType: fromLocal.contentType,
        bytes: fromLocal.bytes,
      });
    } catch {
      // PGlite/Postgres may be unavailable; still return local bytes.
    }
    return fromLocal;
  }

  return null;
}

/** @deprecated use resolveMasterAudio — kept for align path file probes */
export async function resolveMasterFile(
  song: Pick<SingSong, "id" | "audioUrl">,
): Promise<{ absolutePath: string; contentType: string; filename: string } | null> {
  for (const root of [PRIVATE_MASTERS_DIR, MASTERS_DIR, BUNDLED_MASTERS_DIR]) {
    for (const name of candidateFilenames(song)) {
      try {
        const absolutePath = resolveUnderRoot(root, name);
        await fs.access(absolutePath);
        const ext = name.split(".").pop()!.toLowerCase();
        return { absolutePath, contentType: contentTypeFor(ext), filename: name };
      } catch {
        // try next
      }
    }
  }
  return null;
}
