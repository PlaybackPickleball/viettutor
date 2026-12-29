import { scenarioById, type Phrase, type SessionSetup } from "./catalog";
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
  transcript: Pick<Caption, "who" | "text">[];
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

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, max) : "";
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object") : [];

export function recapRequest(scenarioGoal: string): string {
  return `Review the conversation above for the learner's recap. Reply with JSON only, no markdown:
{"goalAchieved": boolean, "goalEvidence": string, "corrections": [{"said": string, "better": string, "why": string}], "vocabulary": [{"vi": string, "en": string}]}
- goalAchieved is true only if the learner clearly did this in Vietnamese: ${scenarioGoal}
- goalEvidence quotes the learner's words exactly as transcribed.
- corrections: up to 3 real mistakes the learner made in Vietnamese. "said" must quote the learner exactly. "better" is natural Southern Vietnamese with diacritics. "why" is one short English sentence. Use an empty list if there were none or if the speech was unclear. Do not correct regional Southern usage.
- vocabulary: 3 to 5 useful Vietnamese words or short phrases from this conversation, with diacritics, and their English meaning.
- No scores, ratings or percentages.`;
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
  const transcript = args.captions.filter((c) => c.text.trim()).map(({ who, text }) => ({ who, text: text.trim() }));
  const learner = transcript.filter((c) => c.who === "learner").map((c) => c.text);
  const lines = transcript.map((c) => c.text);
  const s = learner.length ? (args.suggestion ?? {}) : {};

  const evidence = str(s.goalEvidence, 240);
  const goalEvidence = s.goalAchieved === true && words(evidence).length >= 2 && quotedFrom(evidence, learner) ? evidence : null;

  const corrections: Correction[] = [];
  for (const c of list(s.corrections)) {
    const said = str(c.said, 200);
    const better = str(c.better, 200);
    const why = str(c.why, 240);
    if (!said || !better || !why || phraseKey(said) === phraseKey(better)) continue;
    if (!quotedFrom(said, learner) || /\d+\s*%/.test(why)) continue;
    corrections.push({ said, better, why });
    if (corrections.length === 3) break;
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
    if (!quotedFrom(vi, lines)) continue;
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
