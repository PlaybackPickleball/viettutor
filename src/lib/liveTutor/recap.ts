import { scenarioById, type Phrase, type ScenarioId, type SessionSetup } from "./catalog";
import type { Caption } from "./conversation";
import { courseEntry, phraseKey, practiceLesson } from "./lessons";

export type Correction = { said: string; better: string; why: string };

export type VocabSource = "reviewed" | "course" | "ai";
export type RecapWord = Phrase & { source: VocabSource; nativePath: string | null; example: string };

export type Recap = {
  setup: SessionSetup;
  seconds: number;
  goal: string;
  goalEvidence: string | null;
  corrections: Correction[];
  words: RecapWord[];
  transcript: Pick<Caption, "id" | "who" | "text">[];
  endedBy: "learner" | "time" | "dropped";
};

const words = (text: string) =>
  text
    .normalize("NFC")
    .toLocaleLowerCase("vi")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/** True when the quote really appears in one of these lines, word for word. */
export function quotedFrom(quote: string, lines: string[]): boolean {
  const q = words(quote);
  if (q.length === 0) return false;
  const needle = ` ${q.join(" ")} `;
  return lines.some((line) => ` ${words(line).join(" ")} `.includes(needle));
}

/** Northern and Southern forms of the same everyday word are not mistakes. */
function southernEquivalent(said: string, better: string): boolean {
  const fold = (text: string) =>
    phraseKey(text)
      .replace(/\bkhông\b/g, "hông")
      .replace(/\bnhé\b/g, "nha")
      .replace(/\bmẹ\b/g, "má")
      .replace(/\bbố\b/g, "ba");
  return fold(said) === fold(better);
}

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, max) : "";
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object") : [];

/** What counts as reaching each goal, so the review looks for something concrete. */
const GOAL_CHECKS: Record<ScenarioId, string> = {
  free: "The LEARNER took part in at least two exchanges in Vietnamese on a topic.",
  home: "The LEARNER talked about their own day AND asked about the tutor's day or well-being.",
  cafe: "The LEARNER ordered a drink, asked for one change to it, and asked the price.",
  market: "The LEARNER asked a price and chose something or an amount to buy.",
  saigon: "The LEARNER introduced themselves, asked for directions, and suggested or agreed to a plan.",
  lesson: "The LEARNER used at least two of the words or sentences being practiced.",
};

const TEXT = { type: "string" };
const LINE = { type: "integer" };
const rows = (properties: Record<string, object>) => ({
  type: "array",
  items: { type: "object", properties, required: Object.keys(properties) },
});
const RECAP_FIELDS = {
  goal_reached: { type: "boolean" },
  goal_line: LINE,
  corrections: rows({ line: LINE, corrected_vietnamese: TEXT, reason_in_english: TEXT }),
  vocabulary: rows({ vietnamese: TEXT, english: TEXT }),
};

/** A forced tool call returns usable JSON far more reliably than asking for it in plain text. */
export const RECAP_TOOL = {
  type: "function",
  name: "save_recap",
  description: "Save the lesson recap.",
  parameters: { type: "object", properties: RECAP_FIELDS, required: Object.keys(RECAP_FIELDS) },
};

export function recapRequest(setup: SessionSetup): string {
  return `You are reviewing a finished Vietnamese lesson for the learner. The numbered transcript follows. Fill in the save_recap tool.
goal_reached: true if this happened across the LEARNER lines, even in simple or imperfect Vietnamese: ${GOAL_CHECKS[setup.scenario]}
goal_line: the number of the LEARNER line that best shows this, or 0 if goal_reached is false.
corrections: up to 3. Quote only words that appear in that LEARNER line. Where a TUTOR reply corrects or rephrases the LEARNER line before it, give that LEARNER line's number, the TUTOR's own corrected Vietnamese phrase copied from that reply, and one short reason written in English. Add another LEARNER line only for an obvious Vietnamese mistake such as a wrong classifier (cái for a drink that should be ly). Skip LEARNER lines that are entirely in English. Do not correct natural Southern usage such as hông, nha, má, or ly. Use [] when there are none.
vocabulary: four useful Vietnamese words or short phrases of one to four words taken from the transcript, with English translations.
No scores or percentages.`;
}

/** The turns the recap reviews. Line numbers start at 1. */
export function recapTurns(captions: Pick<Caption, "who" | "text">[]): Pick<Caption, "who" | "text">[] {
  return captions
    .filter((c) => c.text.trim())
    .slice(-30)
    .map((c) => ({ who: c.who, text: c.text.replace(/\s+/g, " ").trim().slice(0, 300) }));
}

export function recapInput(turns: Pick<Caption, "who" | "text">[]): string {
  return turns.map((c, i) => `${i + 1}. ${c.who === "tutor" ? "TUTOR" : "LEARNER"}: ${c.text}`).join("\n");
}

/** Turns the tool's line numbers back into what the learner said. */
export function recapSuggestion(
  raw: Record<string, unknown> | null,
  turns: Pick<Caption, "who" | "text">[],
): Record<string, unknown> | null {
  if (!raw) return null;
  const learnerLine = (n: unknown) => {
    const turn = typeof n === "number" && Number.isInteger(n) ? turns[n - 1] : undefined;
    return turn?.who === "learner" ? turn.text : "";
  };
  return {
    goalAchieved: raw.goal_reached === true,
    goalEvidence: learnerLine(raw.goal_line),
    corrections: list(raw.corrections).map((c) => ({ said: learnerLine(c.line), better: c.corrected_vietnamese, why: c.reason_in_english })),
    vocabulary: list(raw.vocabulary).map((v) => ({ vi: v.vietnamese, en: v.english })),
  };
}

export function parseRecapJson(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function toWord(p: Phrase, ai: boolean, transcript: string[]): RecapWord {
  const known = courseEntry(p.vi);
  const example = transcript.find((line) => quotedFrom(p.vi, [line])) ?? p.vi;
  if (known) {
    return {
      vi: known.vi,
      en: known.en,
      source: known.reviewed ? "reviewed" : "course",
      nativePath: known.nativePath,
      example: example.slice(0, 300),
    };
  }
  return { vi: p.vi, en: p.en, source: ai ? "ai" : "course", nativePath: null, example: example.slice(0, 300) };
}

/** Builds the recap. Claims without evidence in this session's captions are dropped. */
export function buildRecap(args: {
  setup: SessionSetup;
  seconds: number;
  captions: Caption[];
  suggestion: Record<string, unknown> | null;
  endedBy: Recap["endedBy"];
}): Recap {
  const scenario = scenarioById(args.setup.scenario)!;
  const lesson = practiceLesson(args.setup.lessonId);
  const approved = lesson ? lesson.items : scenario.vocabulary;
  const transcript = args.captions.filter((c) => c.text.trim()).map(({ id, who, text }) => ({ id, who, text: text.trim() }));
  const learner = transcript.filter((c) => c.who === "learner").map((c) => c.text);
  const lines = transcript.map((c) => c.text);
  const s = learner.length ? (args.suggestion ?? {}) : {};

  const evidence = str(s.goalEvidence, 300);
  const goalEvidence = s.goalAchieved === true && words(evidence).length >= 2 && quotedFrom(evidence, learner) ? evidence : null;

  const corrections: Correction[] = [];
  for (const c of list(s.corrections)) {
    const said = str(c.said, 300);
    const better = str(c.better, 300);
    const why = str(c.why, 240);
    if (!said || !better || !why || phraseKey(said) === phraseKey(better)) continue;
    if (!quotedFrom(said, learner) || /\d+\s*%/.test(why)) continue;
    if (southernEquivalent(said, better)) continue;
    if (corrections.some((x) => phraseKey(x.said) === phraseKey(said))) continue;
    corrections.push({ said, better, why });
    if (corrections.length === 3) break;
  }
  // The app keeps a drink-classifier mistake even when the live tutor missed it.
  if (corrections.length < 3) {
    for (let i = 0; i < transcript.length && corrections.length < 3; i += 1) {
      const said = transcript[i]!;
      if (said.who !== "learner") continue;
      if (!/\bcái\b/i.test(said.text) || !/cà phê|trà|nước|sinh tố/i.test(said.text)) continue;
      if (corrections.some((c) => quotedFrom(c.said, [said.text]) || phraseKey(c.said) === phraseKey(said.text))) continue;
      corrections.push({
        said: said.text,
        better: said.text.replace(/\bcái\b/i, "ly"),
        why: "Drinks are counted with ly, not cái.",
      });
    }
  }

  const picked: RecapWord[] = [];
  const add = (p: Phrase, ai: boolean) => {
    if (picked.length >= 5 || !p.vi || !p.en) return;
    if (picked.some((w) => phraseKey(w.vi) === phraseKey(p.vi))) return;
    picked.push(toWord(p, ai, lines));
  };
  for (const v of list(s.vocabulary)) {
    const vi = str(v.vi, 80);
    const en = str(v.en, 100);
    if (!quotedFrom(vi, lines) || /["“”]/.test(vi)) continue;
    const known = approved.find((a) => phraseKey(a.vi) === phraseKey(vi));
    add(known ?? { vi, en }, !known);
  }
  for (const a of approved) if (quotedFrom(a.vi, lines)) add(a, false);
  // Short scenarios still offer at least three words to take away.
  for (const a of approved) if (picked.length < 3) add(a, false);
  if (picked.length < 3) {
    for (const a of scenarioById("free")!.vocabulary) if (picked.length < 3) add(a, false);
  }

  return {
    setup: args.setup,
    seconds: Math.max(0, Math.round(args.seconds)),
    goal: scenario.goal,
    goalEvidence,
    corrections,
    words: picked,
    transcript,
    endedBy: args.endedBy,
  };
}
