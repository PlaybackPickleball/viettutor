import { describe, expect, it } from "vitest";
import { lyricRevisionOf } from "./lyricRevision";

describe("lyricRevisionOf", () => {
  it("changes when Vietnamese text changes and stays stable for the same lyrics", () => {
    const a = lyricRevisionOf([
      { id: "l1", textVi: "Bây giờ mình về nha." },
      { id: "l2", textVi: "Bây giờ mình về nha." },
    ]);
    const b = lyricRevisionOf([
      { id: "l1", textVi: "Bây giờ mình về nha." },
      { id: "l2", textVi: "Bây giờ mình về nha." },
    ]);
    const c = lyricRevisionOf([
      { id: "l1", textVi: "Bây giờ mình về nha." },
      { id: "l2", textVi: "Cảm ơn bạn." },
    ]);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
