/** Read song title and artist from a local audio file. Never uploads the file. */

export type AudioSongMeta = {
  title: string;
  artist: string;
  album: string;
  source: "tags" | "filename";
};

function decodeText(bytes: Uint8Array, encoding: number): string {
  if (encoding === 1 || encoding === 2) {
    const utf16 = encoding === 2 ? "utf-16be" : "utf-16le";
    try {
      return new TextDecoder(utf16).decode(bytes).replace(/\0/g, "").trim();
    } catch {
      return "";
    }
  }
  if (encoding === 3) {
    return new TextDecoder("utf-8").decode(bytes).replace(/\0/g, "").trim();
  }
  return new TextDecoder("latin1").decode(bytes).replace(/\0/g, "").trim();
}

function readId3(buffer: ArrayBuffer): { title: string; artist: string; album: string } | null {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10) return null;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return null;
  const version = bytes[3] ?? 0;
  const size =
    ((bytes[6]! & 0x7f) << 21) |
    ((bytes[7]! & 0x7f) << 14) |
    ((bytes[8]! & 0x7f) << 7) |
    (bytes[9]! & 0x7f);
  const end = Math.min(bytes.length, 10 + size);
  let offset = 10;
  const tags = { title: "", artist: "", album: "" };
  while (offset + 10 <= end) {
    const id = String.fromCharCode(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const frameSize =
      version === 4
        ? ((bytes[offset + 4]! & 0x7f) << 21) |
          ((bytes[offset + 5]! & 0x7f) << 14) |
          ((bytes[offset + 6]! & 0x7f) << 7) |
          (bytes[offset + 7]! & 0x7f)
        : (bytes[offset + 4]! << 24) |
          (bytes[offset + 5]! << 16) |
          (bytes[offset + 6]! << 8) |
          bytes[offset + 7]!;
    if (frameSize <= 0 || offset + 10 + frameSize > end) break;
    const body = bytes.subarray(offset + 10, offset + 10 + frameSize);
    const text = body.length > 1 ? decodeText(body.subarray(1), body[0] ?? 0) : "";
    if (id === "TIT2" && text) tags.title = text;
    if (id === "TPE1" && text) tags.artist = text;
    if (id === "TALB" && text) tags.album = text;
    offset += 10 + frameSize;
  }
  if (!tags.title && !tags.artist) return null;
  return tags;
}

export function cleanAudioFilename(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function metaFromFilename(fileName: string): AudioSongMeta {
  const cleaned = cleanAudioFilename(fileName);
  const parts = cleaned.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0]!.trim(),
      title: parts.slice(1).join(" - ").trim(),
      album: "",
      source: "filename",
    };
  }
  return { title: cleaned, artist: "", album: "", source: "filename" };
}

export async function readAudioSongMeta(file: File): Promise<AudioSongMeta> {
  const fallback = metaFromFilename(file.name);
  try {
    const slice = file.slice(0, Math.min(file.size, 256 * 1024));
    const tags = readId3(await slice.arrayBuffer());
    if (!tags) return fallback;
    return {
      title: tags.title || fallback.title,
      artist: tags.artist || fallback.artist,
      album: tags.album,
      source: "tags",
    };
  } catch {
    return fallback;
  }
}

export function stripVietnameseAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}
