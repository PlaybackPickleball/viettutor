/** What the live screen knows about the call, built only from Realtime session events. */

export type TutorMood = "idle" | "listening" | "thinking" | "speaking";

export type Caption = {
  id: string;
  who: "learner" | "tutor";
  text: string;
  done: boolean;
  en?: string;
  /** A reply the tutor modeled for the learner to say. */
  modeled?: boolean;
};

export type Conversation = {
  mood: TutorMood;
  captions: Caption[];
  responding: string | null;
  playing: boolean;
  replies: number;
};

export type RtEvent = { type: string; [key: string]: unknown };

export const EMPTY_CONVERSATION: Conversation = {
  mood: "idle",
  captions: [],
  responding: null,
  playing: false,
  replies: 0,
};

type Resp = { id?: string; conversation_id?: string | null; status?: string; metadata?: Record<string, string> | null };

export function sideTopic(event: RtEvent): { topic: string; ref?: string } | null {
  const r = event.response as Resp | undefined;
  if (!r?.metadata?.topic) return null;
  return { topic: r.metadata.topic, ref: r.metadata.ref };
}

export function upsertCaption(captions: Caption[], id: string, who: Caption["who"], patch: Partial<Caption>): Caption[] {
  const at = captions.findIndex((c) => c.id === id);
  if (at < 0) return [...captions, { id, who, text: "", done: false, ...patch }];
  return captions.map((c, i) => (i === at ? { ...c, ...patch } : c));
}

function append(captions: Caption[], id: string, who: Caption["who"], delta: string): Caption[] {
  const before = captions.find((c) => c.id === id)?.text ?? "";
  return upsertCaption(captions, id, who, { text: before + delta });
}

export function reduceConversation(state: Conversation, e: RtEvent): Conversation {
  const item = String(e.item_id ?? "");
  const text = (key: string) => String(e[key] ?? "");
  switch (e.type) {
    case "input_audio_buffer.speech_started":
      return {
        ...state,
        mood: "listening",
        playing: false,
        captions: upsertCaption(state.captions, item, "learner", {}),
      };
    case "input_audio_buffer.speech_stopped":
      return { ...state, mood: "thinking" };
    case "input_audio_buffer.committed":
      return {
        ...state,
        mood: state.mood === "speaking" ? state.mood : "thinking",
        captions: upsertCaption(state.captions, item, "learner", {}),
      };
    case "conversation.item.input_audio_transcription.delta":
      return { ...state, captions: append(state.captions, item, "learner", text("delta")) };
    case "conversation.item.input_audio_transcription.completed":
      return {
        ...state,
        captions: upsertCaption(state.captions, item, "learner", { text: text("transcript").trim(), done: true }),
      };
    case "conversation.item.input_audio_transcription.failed":
      return { ...state, captions: upsertCaption(state.captions, item, "learner", { text: "", done: true }) };
    case "response.created": {
      if (sideTopic(e)) return state;
      const r = e.response as Resp | undefined;
      return { ...state, responding: r?.id ?? "", mood: state.mood === "listening" ? "listening" : "thinking" };
    }
    case "output_audio_buffer.started":
      return { ...state, playing: true, mood: "speaking" };
    case "output_audio_buffer.stopped":
    case "output_audio_buffer.cleared":
      return {
        ...state,
        playing: false,
        mood: state.mood === "listening" ? "listening" : state.responding !== null ? "thinking" : "idle",
      };
    case "response.output_audio_transcript.delta":
      return { ...state, captions: append(state.captions, item, "tutor", text("delta")) };
    case "response.output_audio_transcript.done":
      return {
        ...state,
        captions: upsertCaption(state.captions, item, "tutor", { text: text("transcript").trim(), done: true }),
      };
    case "response.done": {
      if (sideTopic(e)) return state;
      const r = e.response as Resp | undefined;
      const cancelled = r?.status === "cancelled";
      const playing = cancelled ? false : state.playing;
      const mood: TutorMood = state.mood === "listening" ? "listening" : playing ? "speaking" : "idle";
      return {
        ...state,
        captions: state.captions.some((c) => c.who === "tutor" && !c.done)
          ? state.captions.map((c) => (c.who === "tutor" && !c.done ? { ...c, text: c.text.trim(), done: true } : c))
          : state.captions,
        responding: null,
        playing,
        mood,
        replies: state.replies + (r?.status === "completed" ? 1 : 0),
      };
    }
    default:
      return state;
  }
}

export function visibleCaptions(state: Conversation): Caption[] {
  return state.captions.filter((c) => c.text.trim());
}

export const GREETING_REQUEST =
  "GREETING: Open the conversation now with only a short greeting and one simple question for the learner. Do not model replies or explain vocabulary yet.";

export type Command = "REPEAT_SLOWLY" | "HINT" | "FULL_ANSWER";

const ENGLISH = /\b(the|you|your|means|please|what|would|try|this|that|and|with|how|want|is|say)\b/i;

function sentences(line: string): string[] {
  return (line.normalize("NFC").replace(/\s+/g, " ").slice(0, 500).match(/[^.!?…]+[.!?…]?/g) ?? [])
    .map((x) => x.trim())
    .filter(Boolean);
}

/** The Vietnamese sentence worth practicing again, split into short chunks that read slowly. */
export function slowPhrase(line: string): string | null {
  const isVietnamese = (x: string) => /[à-ỹđ]/i.test(x) && !ENGLISH.test(x);
  const all = sentences(line);
  const vietnamese = all.filter(isVietnamese);
  const pool = vietnamese.length ? vietnamese : all;
  // A phrase the tutor quoted for the learner is the one they most likely want again.
  const quoted = [...line.normalize("NFC").matchAll(/["“]([^"”]{3,120})["”]/g)]
    .map((m) => m[1]!.trim())
    .filter((q) => isVietnamese(q) && q.split(/\s+/).length >= 3);
  const pick = quoted.at(-1) ?? [...pool].reverse().find((x) => x.endsWith("?")) ?? pool.at(-1);
  if (!pick) return null;
  const clauses = pick.replace(/["“”()]/g, "").split(/[,;:]+/).map((x) => x.replace(/[.!?…]+/g, " ").trim()).filter(Boolean);
  let kept: string[] = [];
  for (const clause of clauses) {
    const next = clause.split(/\s+/);
    if (kept.length >= 4 && kept.length + next.length > 12) break;
    kept = [...kept, ...next];
  }
  const parts = kept.slice(0, 14);
  if (!parts[0]) return null;
  const chunks: string[] = [];
  for (let i = 0; i < parts.length; i += 3) chunks.push(parts.slice(i, i + 3).join(" "));
  return chunks.join("... ") || null;
}

/**
 * The request behind a control. `line` is the tutor turn the learner last heard,
 * before any earlier control reply replaced it.
 */
export function commandText(command: Command, line: string | null, learnerSelf?: string): string {
  const all = line ? sentences(line) : [];
  const question = [...all].reverse().find((x) => x.endsWith("?"));
  const turn = all.join(" ").slice(0, 300);
  const asked = question
    ? ` The tutor's question the learner must answer: "${question}"`
    : turn
      ? ` The tutor last said: "${turn}" Build on what the learner is expected to say next.`
      : "";
  const self = learnerSelf ? `"${learnerSelf}"` : "the learner's pronoun";
  switch (command) {
    case "REPEAT_SLOWLY": {
      const phrase = line ? slowPhrase(line) : null;
      return phrase
        ? `REPEAT_SLOWLY: Say this exactly once, slowly, pausing at each "...", and say nothing else: ${phrase}`
        : "REPEAT_SLOWLY: Say your last Vietnamese sentence again once, slowly, in short chunks.";
    }
    case "HINT":
      return `HINT: Act as the language teacher now. Think of a reply for the learner, where ${self} means "I". Say a useful starter of three to five Vietnamese words from that reply, and stop. Do not stop at dạ, ừ, or a pronoun alone. Do not ask a question.${asked}`;
    case "FULL_ANSWER":
      return `FULL_ANSWER: You are now the language teacher. Model one complete, natural Vietnamese reply for the learner to copy, where ${self} means "I", then briefly ask the learner to repeat it.${asked}`;
  }
}

/** The JSON a side response produced. */
export function responseText(event: RtEvent): string {
  const output =
    (
      event.response as
        | { output?: { type?: string; phase?: string; arguments?: string; content?: { text?: string }[] }[] }
        | undefined
    )?.output ?? [];
  const call = output.find((o) => o.type === "function_call");
  if (call) return call.arguments ?? "";
  const finals = output.filter((o) => o.phase !== "commentary");
  return (finals.length ? finals : output).flatMap((o) => o.content ?? []).map((c) => c.text ?? "").join("");
}
