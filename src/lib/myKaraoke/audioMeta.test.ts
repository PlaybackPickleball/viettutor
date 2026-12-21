import { describe, expect, it } from "vitest";
import { metaFromFilename, readAudioSongMeta, stripVietnameseAccents } from "./audioMeta";

function id3File(title: string, artist: string): File {
  const frames: number[] = [];
  function frame(id: string, text: string) {
    const payload = [3, ...new TextEncoder().encode(text)];
    const size = payload.length;
    frames.push(
      id.charCodeAt(0),
      id.charCodeAt(1),
      id.charCodeAt(2),
      id.charCodeAt(3),
      (size >> 24) & 0xff,
      (size >> 16) & 0xff,
      (size >> 8) & 0xff,
      size & 0xff,
      0,
      0,
      ...payload,
    );
  }
  frame("TIT2", title);
  frame("TPE1", artist);
  const size = frames.length;
  const header = [
    0x49, 0x44, 0x33, 3, 0, 0,
    (size >> 21) & 0x7f,
    (size >> 14) & 0x7f,
    (size >> 7) & 0x7f,
    size & 0x7f,
  ];
  return new File([new Uint8Array([...header, ...frames])], "track.mp3", { type: "audio/mpeg" });
}

describe("audio metadata", () => {
  it("splits artist and title from a cleaned filename", () => {
    expect(metaFromFilename("Toc_Tien - Ngay Mai.mp3")).toEqual({
      artist: "Toc Tien",
      title: "Ngay Mai",
      album: "",
      source: "filename",
    });
  });

  it("reads ID3 title and artist and keeps Vietnamese accents", async () => {
    const meta = await readAudioSongMeta(id3File("Ngày Mai", "Tóc Tiên"));
    expect(meta).toMatchObject({ title: "Ngày Mai", artist: "Tóc Tiên", source: "tags" });
  });

  it("strips accents for a fallback search", () => {
    expect(stripVietnameseAccents("Ngày Mai")).toBe("Ngay Mai");
  });
});
