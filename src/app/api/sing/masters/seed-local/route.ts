import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requireSingAdmin } from "@/lib/karaoke/adminAuth";
import { getSong } from "@/lib/sing/catalog";
import { upsertMasterAudio } from "@/lib/sing/masters.server";
import { parseSafeSongId } from "@/lib/karaoke/safeId";

export const runtime = "nodejs";
export const maxDuration = 120;

const ROOTS = [
  path.join(/* turbopackIgnore: true */ process.cwd(), "private-media", "ami-sing", "masters"),
  path.join(/* turbopackIgnore: true */ process.cwd(), "data", "sing", "masters"),
  path.join(/* turbopackIgnore: true */ process.cwd(), "data", "sing", "bundled-masters"),
];

const SONG_IDS = ["hat-mua-vuong-van", "ngay-mai-nguoi-ta-lay-chong"] as const;

/**
 * Admin-only: copy gitignored local masters into Postgres so /api/sing/stream
 * can serve them without packing audio into the publish bundle.
 */
export async function POST(request: Request) {
  const identity = await requireSingAdmin(request);
  if (identity instanceof Response) return identity;

  const seeded: { songId: string; filename: string; bytes: number }[] = [];
  const missing: string[] = [];

  for (const songId of SONG_IDS) {
    const id = parseSafeSongId(songId);
    if (!id) continue;
    const song = getSong(id);
    if (!song) {
      missing.push(songId);
      continue;
    }

    let found: { filename: string; bytes: Buffer; contentType: string } | null = null;
    const names = [
      song.audioUrl?.startsWith("master:") ? song.audioUrl.slice(7) : null,
      `${id}.mp3`,
      `${id}.wav`,
    ].filter(Boolean) as string[];

    outer: for (const root of ROOTS) {
      for (const name of names) {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp3|wav|m4a|ogg)$/i.test(name)) continue;
        try {
          const file = path.join(root, name);
          const resolvedRoot = path.resolve(root);
          const resolvedFile = path.resolve(file);
          if (!resolvedFile.startsWith(resolvedRoot + path.sep)) continue;
          const bytes = await fs.readFile(resolvedFile);
          const ext = name.split(".").pop()!.toLowerCase();
          found = {
            filename: name,
            bytes,
            contentType:
              ext === "wav"
                ? "audio/wav"
                : ext === "m4a"
                  ? "audio/mp4"
                  : ext === "ogg"
                    ? "audio/ogg"
                    : "audio/mpeg",
          };
          break outer;
        } catch {
          // try next
        }
      }
    }

    if (!found) {
      missing.push(songId);
      continue;
    }
    await upsertMasterAudio({
      songId: id,
      filename: found.filename,
      contentType: found.contentType,
      bytes: found.bytes,
    });
    seeded.push({ songId: id, filename: found.filename, bytes: found.bytes.length });
  }

  return NextResponse.json({ ok: true, seeded, missing });
}
