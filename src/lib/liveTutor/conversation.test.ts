import { afterEach, describe, expect, it, vi } from "vitest";
import { reviewCount } from "@/lib/review/queue";
import { loadVocab } from "@/lib/vocab/store";
import { sceneForPath } from "@/lib/nav/scene";
import { saveTutorWord } from "./browserStore";
import { parseSetup, SCENARIOS, type SessionSetup } from "./catalog";
import {
  commandText,
  EMPTY_CONVERSATION,
  reduceConversation,
  responseText,
  visibleCaptions,
  type Caption,
  type RtEvent,
} from "./conversation";
import { buildInstructions, CORE_INSTRUCTIONS, sessionContext } from "./instructions";
import { practiceLesson, practiceLessons } from "./lessons";
import { buildRecap, parseRecapJson, recapInput, recapRequest, recapSuggestion, recapTurns } from "./recap";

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
    const revisit = buildInstructions(sessionContext(home, [{ said: "một cái cà phê", better: "một ly cà phê", why: "Drinks use ly." }])!, home.mode);
    expect(revisit).toContain("một ly cà phê");
    expect(revisit).not.toContain("undefined");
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

  it("finishes a tutor caption that was cut off", () => {
    const events: RtEvent[] = [
      { type: "response.created", response: { id: "r" } },
      { type: "response.output_audio_transcript.delta", item_id: "t", delta: "Chào em " },
      { type: "response.done", response: { id: "r", status: "cancelled" } },
    ];
    expect(events.reduce(reduceConversation, EMPTY_CONVERSATION).captions[0]).toMatchObject({ text: "Chào em", done: true });
  });

  it("points controls at the tutor's question", () => {
    const line = "Dạ chào em. Em uống gì?";
    expect(commandText("HINT", line)).toMatch(/^HINT:.*"Em uống gì\?"$/);
    expect(commandText("FULL_ANSWER", line)).toContain('"Em uống gì?"');
    expect(commandText("REPEAT_SLOWLY", "Chào em, em uống gì hôm nay? You can pick.")).toContain("Chào em em... uống gì hôm... nay");
    expect(commandText("REPEAT_SLOWLY", "Bạn có thể nói: “Mình rất đói.” Bạn thử nói lại nhé.")).toMatch(/: Mình rất đói$/);
    expect(commandText("HINT", null)).not.toContain('""');
  });

  it("reads a side answer from its tool call or final text", () => {
    const read = (output: unknown[]) => responseText({ type: "response.done", response: { output } });
    expect(read([{ phase: "commentary", content: [{ text: "Okay." }] }, { type: "function_call", arguments: "{}" }])).toBe("{}");
    expect(read([{ phase: "commentary", content: [{ text: "Okay." }] }, { content: [{ text: "Hello" }] }])).toBe("Hello");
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
    expect(build(null).corrections[0]).toMatchObject({
      said: "Cho em một cái cà phê sữa đá.",
      better: "Cho em một ly cà phê sữa đá.",
    });
    expect(
      build(null, [
        cap("1", "learner", "Cho tôi một cái cà phê sữa đá."),
        cap("2", "tutor", "Bạn nói đúng rồi, câu đó nghe rất tự nhiên."),
      ]).corrections[0]?.better,
    ).toBe("Cho tôi một ly cà phê sữa đá.");
    expect(
      build({
        corrections: [{ said: "Cho em một cái cà phê sữa đá.", better: "Cho em một cái cà phê sữa đá.", why: "Same." }],
      }).corrections.map((c) => c.better),
    ).toEqual(["Cho em một ly cà phê sữa đá."]);
    expect(
      buildRecap({
        setup: SETUP,
        seconds: 20,
        captions: [cap("1", "learner", "Tôi không biết.")],
        suggestion: { corrections: [{ said: "Tôi không biết.", better: "Tôi hông biết.", why: "Southern form." }] },
        endedBy: "learner",
      }).corrections,
    ).toHaveLength(0);
    expect(r.seconds).toBe(61);
    expect(build({ goalAchieved: true, goalEvidence: "never spoken" }).goalEvidence).toBeNull();
  });

  it("maps the review's line numbers back to the learner's lines", () => {
    const turns = recapTurns([...CAPTIONS, cap("4", "learner", "  ")]);
    expect(recapInput(turns)).toBe("1. TUTOR: Em uống gì?\n2. LEARNER: Cho em một cái cà phê sữa đá.\n3. TUTOR: Dạ, một ly cà phê sữa đá nha.");
    const r = build(
      recapSuggestion(
        {
          goal_reached: true,
          goal_line: 2,
          corrections: [
            { line: 2, corrected_vietnamese: "Cho em một ly cà phê sữa đá.", reason_in_english: "Use ly for drinks." },
            { line: 3, corrected_vietnamese: "Dạ", reason_in_english: "That was the tutor." },
            { line: 9, corrected_vietnamese: "Dạ", reason_in_english: "No such line." },
          ],
          vocabulary: [{ vietnamese: "ly", english: "glass" }],
        },
        turns,
      ),
    );
    expect(r.goalEvidence).toBe("Cho em một cái cà phê sữa đá.");
    expect(r.corrections).toHaveLength(1);
    expect(r.words[0]?.vi).toBe("ly");
    expect(build(recapSuggestion({ goal_reached: true, goal_line: 1 }, turns)).goalEvidence).toBeNull();
    for (const s of SCENARIOS) expect(recapRequest({ ...SETUP, scenario: s.id })).not.toContain("undefined");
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
