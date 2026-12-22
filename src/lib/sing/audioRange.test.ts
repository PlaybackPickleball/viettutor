import { describe, expect, it } from "vitest";
import { audioByteResponse, audioSliceResponse, parseByteRange } from "./audioRange";

describe("karaoke audio byte ranges", () => {
  it("parses open-ended and suffix ranges", () => {
    expect(parseByteRange("bytes=0-", 100)).toEqual({ start: 0, end: 99 });
    expect(parseByteRange("bytes=10-19", 100)).toEqual({ start: 10, end: 19 });
    expect(parseByteRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(parseByteRange("bytes=200-300", 100)).toBe("unsatisfiable");
    expect(parseByteRange(null, 100)).toBeNull();
  });

  it("returns 206 partial content for seek requests", async () => {
    const bytes = Buffer.from("abcdefghij");
    const request = new Request("http://localhost/api/sing/stream", {
      headers: { range: "bytes=2-5" },
    });
    const res = audioByteResponse(bytes, "audio/mpeg", request);
    expect(res.status).toBe(206);
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect(res.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(res.headers.get("content-length")).toBe("4");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("cdef");
  });

  it("returns a pre-sliced range without re-reading the whole file", async () => {
    const res = audioSliceResponse(Buffer.from("cdef"), "audio/mpeg", { start: 2, end: 5 }, 10);
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("cdef");
  });
});
