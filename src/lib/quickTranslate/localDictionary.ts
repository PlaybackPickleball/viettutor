/**
 * Approved lesson lexicon for Quick Translate — vocab pack + Family Inbox + curated.
 * Never invents translations; miss → caller may try the server (or show local-only).
 */

import { listInboxMissions } from "@/lib/familyInbox/missions";
import type { InboxAudioClip } from "@/lib/familyInbox/types";
import {
  VOCAB_PACK_AUDIO_ENABLED,
  vocabAudioPathForPackId,
} from "@/lib/vocabulary/audio";
import { listPackWords } from "@/lib/vocabulary/catalog";
import { applyAddresseePronouns } from "./addressee";
import { normalizeQtText, qtLookupKey } from "./normalize";
import type {
  AudioStatus,
  QuickTranslateAudio,
  QuickTranslateHit,
  QuickTranslateMiss,
  TranslateContext,
  TranslateDirection,
} from "./types";
import { QT_MAX_CHARS } from "./types";

type LexEntry = {
  id: string;
  kind: "word" | "sentence";
  /** Canonical Vietnamese. */
  vi: string;
  /** Canonical English gloss / translation. */
  en: string;
  example?: { vi: string; en: string };
  audio?: InboxAudioClip;
  /** Optional register variants (EN query → VI). */
  byContext?: Partial<
    Record<Exclude<TranslateContext, "neutral">, { vi: string; en: string; note?: string }>
  >;
  /** Extra EN keys that map here (aliases). */
  enAliases?: string[];
  /** Extra VI keys that map here. */
  viAliases?: string[];
};

function audioFromInbox(clip: InboxAudioClip): QuickTranslateAudio {
  return {
    speakText: clip.text,
    nativePath: clip.nativePath,
    status: clip.status,
    label: audioLabel(clip.status),
    traceNote: clip.traceNote,
  };
}

function audioLabel(status: AudioStatus): string {
  switch (status) {
    case "native_reviewed":
      return "Teacher-reviewed Southern clip";
    case "native_unreviewed":
      return "Native clip · pending Southern teacher review";
    case "tts_fallback":
      return "Synthetic voice";
    case "missing":
      return "Audio unavailable";
  }
}

function packWordAudio(vi: string, packId: number): InboxAudioClip | undefined {
  if (!VOCAB_PACK_AUDIO_ENABLED) return undefined;
  return {
    text: vi,
    nativePath: vocabAudioPathForPackId(packId),
    status: "native_unreviewed",
    traceNote: `Vocab pack v${String(packId).padStart(3, "0")} · pending Southern teacher review`,
  };
}

function ttsClip(text: string, note?: string): InboxAudioClip {
  return {
    text,
    nativePath: null,
    status: "tts_fallback",
    traceNote: note ?? "TTS fallback · pending Southern phrase recording",
  };
}

/** Curated approved extras (Family Inbox tones + common test phrases). */
function curatedEntries(): LexEntry[] {
  return [
    {
      id: "curated:qua-gift",
      kind: "word",
      vi: "quà",
      en: "gift / present",
      example: { vi: "Má có quà cho con", en: "Mom has a gift for you" },
      audio: ttsClip("quà", "Family Inbox · quà (gift) — TTS until Southern word master lands"),
      viAliases: ["quà"],
      enAliases: ["gift", "a gift", "present", "a present"],
    },
    {
      id: "curated:bay-gio",
      kind: "word",
      vi: "bây giờ",
      en: "now",
      audio: ttsClip("bây giờ"),
      enAliases: ["now"],
    },
    {
      id: "curated:cam-on",
      kind: "word",
      vi: "cảm ơn",
      en: "thank you",
      audio: ttsClip("cảm ơn"),
      enAliases: ["thank you", "thanks"],
    },
    {
      id: "curated:qua-visit",
      kind: "word",
      vi: "qua",
      en: "come over / pass by",
      example: { vi: "Tối nay con qua nha", en: "Come over tonight, okay?" },
      audio: ttsClip("qua"),
      enAliases: ["come over", "come by"],
    },
    {
      id: "curated:dinner-ask",
      kind: "sentence",
      vi: "Con ăn cơm chưa?",
      en: "Have you eaten yet?",
      audio: ttsClip("Con ăn cơm chưa?"),
      enAliases: [
        "have you eaten yet",
        "have you eaten yet?",
        "have you eaten",
        "did you eat yet",
        "did you eat yet?",
        "have you eaten yet, kid?",
      ],
      viAliases: [
        "Má ăn cơm chưa?",
        "Ba ăn cơm chưa?",
        "Bạn ăn cơm chưa?",
        "Chị ăn cơm chưa?",
        "Anh ăn cơm chưa?",
        "Em ăn cơm chưa?",
      ],
      byContext: {
        family: {
          vi: "Con ăn cơm chưa?",
          en: "Have you eaten yet?",
          note: "Family is ambiguous. This line is a parent speaking to their child. Pick who you are talking to for Má, Ba, or a friend.",
        },
        child: {
          vi: "Con ăn cơm chưa?",
          en: "Have you eaten yet?",
          note: "Parent to child: con addresses the child, including an adult child.",
        },
        mother: {
          vi: "Má ăn cơm chưa?",
          en: "Have you eaten yet, Má?",
          note: "Child speaking to mother.",
        },
        father: {
          vi: "Ba ăn cơm chưa?",
          en: "Have you eaten yet, Ba?",
          note: "Child speaking to father.",
        },
        friend: {
          vi: "Bạn ăn cơm chưa?",
          en: "Have you eaten yet?",
          note: "Peer: Bạn ăn cơm chưa? Casual speech can drop Bạn.",
        },
        chi: {
          vi: "Chị ăn cơm chưa?",
          en: "Have you eaten yet?",
          note: "Older woman addressed as chị. Do not infer this from a name.",
        },
        anh: {
          vi: "Anh ăn cơm chưa?",
          en: "Have you eaten yet?",
          note: "Older man addressed as anh. Do not infer this from a name.",
        },
        em: {
          vi: "Em ăn cơm chưa?",
          en: "Have you eaten yet?",
          note: "Younger person addressed as em. Do not infer this from a name.",
        },
      },
    },
    {
      id: "curated:already-ate",
      kind: "sentence",
      vi: "Tôi ăn rồi.",
      en: "I already ate.",
      audio: ttsClip("Tôi ăn rồi."),
      enAliases: ["i already ate", "i already ate.", "i've already eaten", "i have already eaten"],
      byContext: {
        family: {
          vi: "Dạ, con ăn rồi.",
          en: "Yes, I’ve eaten already. (to family)",
          note: "Family register from Dinner with Má — not guessing who “you” are.",
        },
        friend: {
          vi: "Mình ăn rồi.",
          en: "I already ate. (to a friend)",
          note: "Casual friend register — optional; you chose “To a friend”.",
        },
        polite: {
          vi: "Dạ, tôi ăn rồi ạ.",
          en: "I’ve already eaten. (polite)",
          note: "Polite softeners — optional; you chose “Polite”.",
        },
        mother: {
          vi: "Dạ, con ăn rồi.",
          en: "I’ve already eaten. (to Mom)",
          note: "Speaking to Mom: you say con.",
        },
        father: {
          vi: "Dạ, con ăn rồi.",
          en: "I’ve already eaten. (to Dad)",
          note: "Speaking to Dad: you say con.",
        },
        chi: {
          vi: "Em ăn rồi.",
          en: "I already ate. (to an older woman)",
          note: "Speaking to chị: you say em.",
        },
        anh: {
          vi: "Em ăn rồi.",
          en: "I already ate. (to an older man)",
          note: "Speaking to anh: you say em.",
        },
      },
    },
    {
      id: "curated:gift-bubble",
      kind: "sentence",
      vi: "Má có quà cho con",
      en: "Mom has a gift for you",
      audio: ttsClip("Má có quà cho con"),
      enAliases: ["mom has a gift for you", "má has a gift for you"],
    },
  ];
}

function buildLexicon(): LexEntry[] {
  const entries: LexEntry[] = [];

  // Family Inbox authored phrases + decode words.
  for (const mission of listInboxMissions()) {
    entries.push({
      id: `inbox:${mission.id}:incoming`,
      kind: "sentence",
      vi: mission.incoming.written,
      en: mission.incoming.glossEn,
      audio: mission.incoming.audio,
      enAliases: [mission.incoming.glossEn],
    });
    entries.push({
      id: `inbox:${mission.id}:reply`,
      kind: "sentence",
      vi: mission.reply.primary.written,
      en: mission.reply.primary.glossEn,
      audio: ttsClip(mission.reply.primary.written),
      enAliases: [mission.reply.primary.glossEn, ...(mission.reply.naturalAlts ?? [])],
    });
    if (mission.transfer) {
      entries.push({
        id: `inbox:${mission.id}:transfer`,
        kind: "sentence",
        vi: mission.transfer.written,
        en: mission.transfer.glossEn,
        audio: mission.transfer.audio,
      });
    }
    // Decode target as a word with the incoming phrase as example when useful.
    entries.push({
      id: `inbox:${mission.id}:decode`,
      kind: "word",
      vi: mission.decode.targetWord,
      en: mission.decode.targetGlossEn,
      example: {
        vi: mission.incoming.written,
        en: mission.incoming.glossEn,
      },
      audio: mission.decode.wordAudio,
    });
  }

  entries.push(...curatedEntries());

  // First-100 pack words (approved lexicon).
  const exampleByVi = new Map<string, { vi: string; en: string }>();
  for (const e of entries) {
    if (e.kind === "sentence") {
      const key = qtLookupKey(e.vi);
      // Index component words later via phrase scan
      void key;
    }
  }
  for (const e of entries) {
    if (e.example) {
      exampleByVi.set(qtLookupKey(e.vi), e.example);
    }
    if (e.kind === "sentence") {
      for (const token of e.vi.split(/\s+/)) {
        const k = qtLookupKey(token.replace(/[?!.,]+$/g, ""));
        if (k && !exampleByVi.has(k)) {
          exampleByVi.set(k, { vi: e.vi, en: e.en });
        }
      }
    }
  }

  for (const word of listPackWords()) {
    const id = `pack:${word.id}`;
    if (entries.some((e) => e.id === id || qtLookupKey(e.vi) === qtLookupKey(word.vi))) {
      // Prefer inbox/curated gloss when already present; still add EN aliases from pack.
      const existing = entries.find((e) => qtLookupKey(e.vi) === qtLookupKey(word.vi));
      if (existing) {
        existing.enAliases = [...new Set([...(existing.enAliases ?? []), word.en, existing.en])];
        if (!existing.audio && word.packId) {
          existing.audio = packWordAudio(word.vi, word.packId);
        }
        if (!existing.example) {
          existing.example = exampleByVi.get(qtLookupKey(word.vi));
        }
      }
      continue;
    }
    entries.push({
      id,
      kind: "word",
      vi: word.vi,
      en: word.en,
      example: exampleByVi.get(qtLookupKey(word.vi)),
      audio: packWordAudio(word.vi, word.packId),
      enAliases: [word.en],
    });
  }

  return entries;
}

let cached: LexEntry[] | null = null;
let byVi: Map<string, LexEntry> | null = null;
let byEn: Map<string, LexEntry> | null = null;

function ensureIndex() {
  if (cached && byVi && byEn) return;
  cached = buildLexicon();
  byVi = new Map();
  byEn = new Map();
  for (const e of cached) {
    byVi.set(qtLookupKey(e.vi), e);
    for (const a of e.viAliases ?? []) byVi.set(qtLookupKey(a), e);
    byEn.set(qtLookupKey(e.en), e);
    for (const a of e.enAliases ?? []) byEn.set(qtLookupKey(a), e);
  }
}

/** Test helper — rebuild after hot module changes. */
export function resetQuickTranslateLexiconForTests() {
  cached = null;
  byVi = null;
  byEn = null;
}

function hitFromEntry(
  entry: LexEntry,
  direction: TranslateDirection,
  query: string,
  context: TranslateContext,
): QuickTranslateHit {
  let vi = entry.vi;
  let en = entry.en;
  let contextNote: string | undefined;
  let contextApplied: TranslateContext = "neutral";

  if (direction === "en_to_vi" && context !== "neutral" && entry.byContext?.[context]) {
    const v = entry.byContext[context]!;
    vi = v.vi;
    en = v.en;
    contextNote = v.note;
    contextApplied = context;
  }

  if (direction === "en_to_vi" && contextApplied === "neutral" && context !== "neutral") {
    const adjusted = applyAddresseePronouns(query, vi, context);
    if (adjusted.changed) {
      vi = adjusted.text;
      contextNote = adjusted.note;
      contextApplied = context;
    } else if (adjusted.note) {
      contextNote = adjusted.note;
    }
  }

  const translation = direction === "en_to_vi" ? vi : en;
  const meaning = entry.kind === "word" ? (direction === "en_to_vi" ? vi : en) : undefined;

  const speakText = vi;
  const audio: QuickTranslateAudio = entry.audio
    ? {
        ...audioFromInbox(
          entry.audio.text === speakText
            ? entry.audio
            : { ...entry.audio, text: speakText, nativePath: null, status: "tts_fallback" },
        ),
        speakText,
      }
    : {
        speakText,
        nativePath: null,
        status: "tts_fallback",
        label: audioLabel("tts_fallback"),
      };

  // When context changed the spoken line, don't claim a mismatched native clip.
  if (entry.audio && entry.audio.text !== speakText) {
    audio.nativePath = null;
    audio.status = "tts_fallback";
    audio.label = audioLabel("tts_fallback");
    audio.traceNote = "Context-specific line · synthetic until a matching Southern take lands";
  }

  return {
    ok: true,
    source: "local",
    direction,
    kind: entry.kind,
    query: normalizeQtText(query),
    translation,
    meaning,
    example: entry.example,
    contextApplied,
    contextNote,
    audio,
    providerNote: "From ẤMi Viet lesson lexicon (local).",
  };
}

export function lookupLocal(args: {
  text: string;
  direction: TranslateDirection;
  context?: TranslateContext;
}): QuickTranslateHit | QuickTranslateMiss {
  const context = args.context ?? "neutral";
  const query = normalizeQtText(args.text);
  if (!query) {
    return { ok: false, code: "empty", message: "Type or paste a word or short sentence." };
  }
  if (query.length > QT_MAX_CHARS) {
    return {
      ok: false,
      code: "too_long",
      message: `Keep it under ${QT_MAX_CHARS} characters.`,
    };
  }

  ensureIndex();
  const key = qtLookupKey(query);
  const entry =
    args.direction === "en_to_vi" ? byEn!.get(key) ?? byVi!.get(key) : byVi!.get(key) ?? byEn!.get(key);

  if (!entry) {
    return {
      ok: false,
      code: "not_found",
      message: "Not in the local lesson dictionary.",
      localOnly: true,
    };
  }

  // If they typed VI while direction is EN→VI (or vice versa), still return the hit
  // with the requested direction for the primary translation field.
  return hitFromEntry(entry, args.direction, query, context);
}

export function localLexiconSize(): number {
  ensureIndex();
  return cached!.length;
}
