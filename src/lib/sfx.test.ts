import { afterEach, describe, expect, it, vi } from "vitest";
import {
  __resetSfxForTests,
  loadSfxEnabled,
  playAnswerCue,
  setSfxEnabled,
  SFX_CORRECT_CACHE_BUST,
  SFX_PREF_KEY,
  SFX_RETRY_CACHE_BUST,
  SFX_URLS,
} from "./sfx";
import { memoryStore } from "./experience/store";

afterEach(() => {
  __resetSfxForTests();
  vi.unstubAllGlobals();
});

describe("sfx preference", () => {
  it("defaults to enabled", () => {
    expect(loadSfxEnabled(memoryStore())).toBe(true);
  });

  it("remembers off without touching lesson audio keys", () => {
    const store = memoryStore({ "ami-lingua.course.v1": '{"version":1}' });
    expect(setSfxEnabled(store, false)).toBe(false);
    expect(loadSfxEnabled(store)).toBe(false);
    expect(store.getItem(SFX_PREF_KEY)).toContain('"enabled":false');
    expect(store.getItem("ami-lingua.course.v1")).toBe('{"version":1}');
  });

  it("can turn back on", () => {
    const store = memoryStore();
    setSfxEnabled(store, false);
    setSfxEnabled(store, true);
    expect(loadSfxEnabled(store)).toBe(true);
  });
});

function stubBrowserAudio(play: ReturnType<typeof vi.fn>) {
  const store = memoryStore();
  vi.stubGlobal("window", {
    localStorage: store,
    AudioContext: undefined,
    webkitAudioContext: undefined,
  });
  vi.stubGlobal(
    "Audio",
    vi.fn(() => ({
      preload: "auto",
      muted: false,
      volume: 1,
      currentTime: 0,
      pause: vi.fn(),
      play,
      setAttribute: vi.fn(),
    })),
  );
  return store;
}

describe("sfx assets", () => {
  it("points bundled cues at cache-busted local uploads", () => {
    expect(SFX_URLS.correct).toBe(`/audio/sfx/correct.mp3?v=${SFX_CORRECT_CACHE_BUST}`);
    expect(SFX_URLS.retry).toBe(`/audio/sfx/retry.mp3?v=${SFX_RETRY_CACHE_BUST}`);
  });
});

describe("playAnswerCue", () => {
  it("skips when voice is queued", () => {
    const play = vi.fn(() => Promise.resolve());
    stubBrowserAudio(play);
    playAnswerCue("correct", { voiceQueued: true, enabled: true });
    expect(play).not.toHaveBeenCalled();
  });

  it("skips when SFX preference is off", () => {
    const play = vi.fn(() => Promise.resolve());
    const store = stubBrowserAudio(play);
    setSfxEnabled(store, false);
    playAnswerCue("retry", { store, enabled: loadSfxEnabled(store) });
    expect(play).not.toHaveBeenCalled();
  });

  it("plays when enabled", () => {
    const play = vi.fn(() => Promise.resolve());
    stubBrowserAudio(play);
    playAnswerCue("correct", { enabled: true });
    expect(play).toHaveBeenCalled();
  });
});
