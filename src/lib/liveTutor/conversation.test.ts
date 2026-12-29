import { afterEach, describe, expect, it, vi } from "vitest";
import { reviewCount } from "@/lib/review/queue";
import { loadVocab } from "@/lib/vocab/store";
import { sceneForPath } from "@/lib/nav/scene";
import { saveTutorWord } from "./browserStore";
import { parseSetup, SCENARIOS, type SessionSetup } from "./catalog";
import { EMPTY_CONVERSATION, reduceConversation, visibleCaptions, type Caption, type RtEvent } from "./conversation";
import { buildInstructions, CORE_INSTRUCTIONS, sessionContext } from "./instructions";
import { practiceLesson, practiceLessons } from "./lessons";
import { buildRecap, parseRecapJson } from "./recap";

const SETUP: SessionSetup = { tutor: "male", level: "beginner", correction: "balanced", scenario: "cafe", mode: "hands_free", role: "chi" };

const cap = (id: string, who: Caption["who"], text: string): Caption => ({ id, who, text, done: true });
const CAPTIONS = [
  cap("1", "tutor", "Em uống gì?"),
  cap("2", "learner", "Cho em một cái cà phê sữa đá."),
  cap("3", "tutor", "Dạ, một ly cà phê sữa đá nha."),
];

afterEach(() => vi.unstubAllGlobals());

describe("setup", () => {
  it("offers six scenarios with goals", () => {
    expect(SCENARIOS).toHaveLength(6);
    for (const s of SCENARIOS) expect(s.goal.length).toBeGreaterThan(10);
  });

  it("requires an explicit relationship where the scene needs one", () => {
    expect(parseSetup({ ...SETUP, role: undefined })).toBeNull();
    expect(parseSetup({ ...SETUP, role: "mother" })).toBeNull();
    expect(parseSetup({ ...SETUP, role: "em" })).toBeNull();
    expect(parseSetup({ ...SETUP, role: "em", selfRole: "anh" })?.selfRole).toBe("anh");
    expect(parseSetup({ ...SETUP, scenario: "lesson" })).toBeNull();
    expect(parseSetup({ ...SETUP, model: "expensive" })).toEqual(SETUP);
  });

  it("uses the core instructions and the chosen kinship terms", () => {
    const home: SessionSetup = { ...SETUP, scenario: "home", role: "mother" };
    const text = buildInstructions(sessionContext(home)!, home.mode);
    expect(text.startsWith(CORE_INSTRUCTIONS)).toBe(true);
    expect(text).toContain("The learner calls you Má and calls themselves con.");
    expect(text).toContain("call the learner con and call yourself Má");
    const friend = buildInstructions(sessionContext({ ...SETUP, scenario: "saigon", role: "friend" })!, "hands_free");
    expect(friend).toContain("call the learner bạn and call yourself mình");
  });

  it("grounds lesson practice in lessons with words", () => {
    expect(practiceLessons().length).toBeGreaterThan(10);
    const lesson = practiceLesson("s-l01")!;
    const ctx = sessionContext({ ...SETUP, scenario: "lesson", role: undefined, lessonId: lesson.id })!;
    expect(ctx.lesson?.items).toEqual(lesson.items);
    expect(practiceLesson("u2-l08")).toBeUndefined();
    expect(sceneForPath("/practice/tutor")).toBeNull();
  });
});

describe("conversation events", () => {
  it("follows speaking, interrupting and listening", () => {
    const events: RtEvent[] = [
      { type: "response.created", response: { id: "r" } },
      { type: "output_audio_buffer.started" },
      { type: "response.output_audio_transcript.delta", item_id: "t", delta: "Chào em" },
      { type: "input_audio_buffer.speech_started", item_id: "l" },
      { type: "output_audio_buffer.cleared" },
      { type: "response.done", response: { id: "r", status: "cancelled" } },
      { type: "input_audio_buffer.speech_stopped", item_id: "l" },
      { type: "conversation.item.input_audio_transcription.completed", item_id: "l", transcript: "Dạ " },
    ];
    const moods: string[] = [];
    const end = events.reduce((s, e) => {
      const next = reduceConversation(s, e);
      moods.push(next.mood);
      return next;
    }, EMPTY_CONVERSATION);
    expect(moods).toEqual(["thinking", "speaking", "speaking", "listening", "listening", "listening", "thinking", "thinking"]);
    expect(visibleCaptions(end).map((c) => c.text)).toEqual(["Chào em", "Dạ"]);
  });

  it("ignores silent side responses", () => {
    const side = { type: "response.created", response: { id: "x", metadata: { topic: "translate" } } };
    expect(reduceConversation(EMPTY_CONVERSATION, side)).toBe(EMPTY_CONVERSATION);
  });
});

describe("recap", () => {
  const build = (suggestion: Record<string, unknown> | null, captions = CAPTIONS) =>
    buildRecap({ setup: SETUP, seconds: 61.4, captions, suggestion, endedBy: "learner" });

  it("keeps only corrections and goals backed by what the learner said", () => {
    const r = build({
      goalAchieved: true,
      goalEvidence: "Cho em một cái cà phê sữa đá",
      corrections: [
        { said: "một cái cà phê", better: "một ly cà phê", why: "Drinks use the classifier ly." },
        { said: "invented words", better: "Gì đó", why: "Made up." },
      ],
    });
    expect(r.goalEvidence).toBe("Cho em một cái cà phê sữa đá");
    expect(r.corrections.map((c) => c.better)).toEqual(["một ly cà phê"]);
    expect(r.seconds).toBe(61);
    expect(build({ goalAchieved: true, goalEvidence: "never spoken" }).goalEvidence).toBeNull();
  });

  it("offers three to five words and marks AI suggestions", () => {
    const r = build({ vocabulary: [{ vi: "cà phê sữa đá nha", en: "iced milk coffee, right" }] });
    expect(r.words[0]).toMatchObject({ vi: "cà phê sữa đá nha", source: "ai" });
    expect(r.words.length).toBeGreaterThanOrEqual(3);
    expect(r.words.length).toBeLessThanOrEqual(5);
    expect(build(null, []).words).toHaveLength(3);
    expect(parseRecapJson("```json\n{\"a\":1}\n```")).toEqual({ a: 1 });
  });

  it("saves words into the existing review queue", () => {
    const mem = new Map<string, string>();
    const store = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
      clear: () => mem.clear(),
      key: (i: number) => [...mem.keys()][i] ?? null,
      get length() {
        return mem.size;
      },
    };
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("localStorage", store);
    vi.stubGlobal("sessionStorage", store);
    const before = reviewCount();
    saveTutorWord(build(null).words[0]!, SETUP);
    expect(loadVocab()).toHaveLength(1);
    expect(reviewCount()).toBe(before + 1);
  });
});
