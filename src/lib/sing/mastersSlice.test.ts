import { describe, expect, it } from "vitest";
import { masterByteLength, resolveMasterSlice, upsertMasterAudio } from "./mastersStore.server";

describe("karaoke master range reads", () => {
  it("returns only the requested bytes from the stored master", async () => {
    const songId = `slice-test-${Date.now()}`;
    const bytes = Buffer.from("abcdefghij");
    await upsertMasterAudio({
      songId,
      filename: `${songId}.mp3`,
      contentType: "audio/mpeg",
      bytes,
    });
    const song = { id: songId, audioUrl: `master:${songId}.mp3` };
    expect(await masterByteLength(song)).toBe(10);
    const slice = await resolveMasterSlice(song, 2, 5);
    expect(slice && !("unsatisfiable" in slice) && slice.bytes.toString()).toBe("cdef");
    const pastEnd = await resolveMasterSlice(song, 20, 24);
    expect(pastEnd).toEqual({ unsatisfiable: true, size: 10 });
  });
});
