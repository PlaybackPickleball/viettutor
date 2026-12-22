import { describe, expect, it } from "vitest";
import { parseWhisperModel } from "./whisperModels";

describe("parseWhisperModel", () => {
  it("keeps the known checkpoint names", () => {
    expect(parseWhisperModel("tiny", "base")).toBe("tiny");
    expect(parseWhisperModel("", "tiny")).toBe("tiny");
    expect(parseWhisperModel("large-v3", "base")).toBe("large-v3");
  });

  it("rejects paths and unknown names", () => {
    expect(parseWhisperModel("/tmp/upload.wav", "tiny")).toBeNull();
    expect(parseWhisperModel("../tiny", "tiny")).toBeNull();
    expect(parseWhisperModel("tiny.pt", "tiny")).toBeNull();
    expect(parseWhisperModel("base ", "tiny")).toBe("base");
  });
});
