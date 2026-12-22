/** HTTP Range helpers so karaoke `<audio>` can seek, skip intro, and loop phrases. */

export type ByteRange = { start: number; end: number };

export function parseByteRange(
  rangeHeader: string | null,
  size: number,
): ByteRange | "unsatisfiable" | null {
  if (!rangeHeader || size <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;

  const startRaw = match[1] ?? "";
  const endRaw = match[2] ?? "";
  if (startRaw === "" && endRaw === "") return null;

  if (startRaw === "") {
    const suffix = Number(endRaw);
    if (!Number.isFinite(suffix) || suffix <= 0) return "unsatisfiable";
    const start = Math.max(0, size - suffix);
    return { start, end: size - 1 };
  }

  const start = Number(startRaw);
  const end = endRaw === "" ? size - 1 : Number(endRaw);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start) {
    return "unsatisfiable";
  }
  if (start >= size) return "unsatisfiable";
  return { start, end: Math.min(end, size - 1) };
}

export function audioByteResponse(
  bytes: Buffer,
  contentType: string,
  request: Request,
  extraHeaders: Record<string, string> = {},
): Response {
  const size = bytes.length;
  const range = parseByteRange(request.headers.get("range"), size);
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    ...extraHeaders,
  });

  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${size}`);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }

  if (range) {
    const slice = bytes.subarray(range.start, range.end + 1);
    headers.set("Content-Length", String(slice.length));
    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
    return new Response(new Uint8Array(slice), { status: 206, headers });
  }

  headers.set("Content-Length", String(size));
  return new Response(new Uint8Array(bytes), { status: 200, headers });
}

/** Serve one already-sliced range without loading the rest of the file again. */
export function audioSliceResponse(
  slice: Buffer,
  contentType: string,
  range: ByteRange,
  size: number,
  extraHeaders: Record<string, string> = {},
): Response {
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Content-Length": String(slice.length),
    "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
    ...extraHeaders,
  });
  return new Response(new Uint8Array(slice), { status: 206, headers });
}

export function audioUnsatisfiableResponse(size: number): Response {
  return new Response(null, {
    status: 416,
    headers: {
      "Content-Range": `bytes */${size}`,
      "Content-Length": "0",
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=300",
    },
  });
}
