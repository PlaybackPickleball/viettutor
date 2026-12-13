/**
 * Three Family Inbox pilot missions — Southern first, teacher-reviewable content.
 * Full phrases: TTS fallback until natural Southern phrase masters land.
 * Word clips reuse vocab pack audio where available (still unreviewed).
 */

import { vocabAudioPathForPackId } from "@/lib/vocabulary/audio";
import type { InboxAudioClip, InboxMission } from "./types";

function ttsPhrase(text: string): InboxAudioClip {
  return {
    text,
    nativePath: null,
    status: "tts_fallback",
    traceNote: "TTS fallback · pending Southern phrase recording (Thanh Ngọc EL v4 A/B candidate only)",
  };
}

function vocabWord(text: string, packId: number): InboxAudioClip {
  return {
    text,
    nativePath: vocabAudioPathForPackId(packId),
    status: "native_unreviewed",
    traceNote: `Vocab pack v${String(packId).padStart(3, "0")} · pending Southern teacher review`,
  };
}

/** Pilot 1 — Dinner with Má */
const DINNER: InboxMission = {
  id: "dinner-ma",
  order: 1,
  titleEn: "Dinner with Má",
  titleVi: "Cơm với Má",
  durationMin: 2,
  fromName: "Má",
  fromRoleEn: "Mom (fictional)",
  threadPreviewEn: "Asks if you’ve eaten yet",
  incoming: {
    written: "Con ăn cơm chưa?",
    glossEn: "Have you eaten yet, kid?",
    audio: ttsPhrase("Con ăn cơm chưa?"),
  },
  openActionEn: "Play voice note",
  decode: {
    promptEn: "Decode the useful word — tap the parts, then pick the vowel.",
    targetWord: "ăn",
    targetGlossEn: "to eat",
    parts: [
      { id: "aw", label: "ă", kind: "sound" },
      { id: "n", label: "n", kind: "spelling" },
    ],
    contrastPromptEn: "Which vowel is in ăn?",
    choices: [
      { id: "aw", label: "ă", glossEn: "short uh — correct here" },
      { id: "a", label: "a", glossEn: "open ah" },
      { id: "aa", label: "â", glossEn: "soft deeper uh" },
    ],
    correctId: "aw",
    contrastHintEn: "a / ă contrast — ăn uses breve ă, not open a.",
    wrongHintEn: "The vowel is ă here: ăn (not “an” with open a).",
    wordAudio: vocabWord("ăn", 51),
  },
  reply: {
    promptEn: "Build a short reply to Má.",
    tileBank: ["Dạ,", "con", "ăn", "rồi.", "chưa", "cơm", "ạ"],
    primary: {
      id: "ate",
      written: "Dạ, con ăn rồi.",
      glossEn: "Yes, I’ve eaten already.",
      acceptMeaning: ["dạ con ăn rồi", "con ăn rồi", "dạ con ăn rồi ạ"],
    },
    naturalAlts: ["Dạ con ăn rồi", "Con ăn rồi.", "Dạ, con ăn rồi ạ."],
    reactionEn: "Má: “Tốt quá!” 😊",
    outcomeEn: "You read and replied to a dinner text.",
  },
  // khăn transfer needs kh — not assumed known; omit for pilot.
  transfer: undefined,
  karaokeHref: null,
};

/** Pilot 2 — Heading home */
const HEADING_HOME: InboxMission = {
  id: "heading-home",
  order: 2,
  titleEn: "Heading home",
  titleVi: "Về nhà",
  durationMin: 2,
  fromName: "Má",
  fromRoleEn: "Mom (fictional)",
  threadPreviewEn: "Asks what time you’re coming home",
  incoming: {
    written: "Mấy giờ con về?",
    glossEn: "What time are you coming home?",
    audio: ttsPhrase("Mấy giờ con về?"),
  },
  openActionEn: "Play voice note",
  decode: {
    promptEn: "Decode về — vowel shape and tone mark.",
    targetWord: "về",
    targetGlossEn: "to return / come home",
    parts: [
      { id: "v", label: "v", kind: "spelling" },
      { id: "ee", label: "ê", kind: "sound" },
      { id: "huyen", label: "huyền (`)", kind: "sound" },
    ],
    contrastPromptEn: "What makes về different from vê?",
    choices: [
      { id: "huyen", label: "huyền tone on ê", glossEn: "falling tone mark" },
      { id: "ee-only", label: "just the letter ê", glossEn: "vowel without tone" },
      { id: "e", label: "open e instead", glossEn: "wrong vowel" },
    ],
    correctId: "huyen",
    contrastHintEn: "Teach vowel (ê) and tone (huyền) separately — both matter in về.",
    wrongHintEn:
      "If you wrote “ve”: add closed ê and the huyền mark → về. Vowel and tone are separate tips.",
    wordAudio: vocabWord("về", 58),
  },
  reply: {
    promptEn: "Tell Má when you’re heading home.",
    tileBank: ["Dạ,", "con", "về", "lúc", "sáu", "giờ.", "năm", "rồi"],
    primary: {
      id: "six",
      written: "Dạ, con về lúc sáu giờ.",
      glossEn: "Yes, I’m coming home at six.",
      acceptMeaning: [
        "dạ con về lúc sáu giờ",
        "con về lúc sáu giờ",
        "dạ con về sáu giờ",
      ],
    },
    naturalAlts: [
      "Dạ con về lúc sáu giờ",
      "Con về lúc sáu giờ.",
      "Dạ, con về sáu giờ.",
    ],
    reactionEn: "Má: “Oke, Má chờ con.”",
    outcomeEn: "You read and replied to a “when are you home?” text.",
  },
  // đề transfer needs đ — not assumed; omit.
  transfer: undefined,
  karaokeHref: null,
};

/** Pilot 3 — Visit & gift (qua vs quà) */
const VISIT_GIFT: InboxMission = {
  id: "visit-gift",
  order: 3,
  titleEn: "Visit & gift",
  titleVi: "Qua nhà · Quà",
  durationMin: 2,
  fromName: "Má",
  fromRoleEn: "Mom (fictional)",
  threadPreviewEn: "Tonight’s visit — or is it a gift?",
  incoming: {
    written: "Tối nay con qua nha",
    glossEn: "Come over tonight, okay?",
    audio: ttsPhrase("Tối nay con qua nha"),
  },
  openActionEn: "Play voice note",
  decode: {
    promptEn: "qua vs quà — same letters, different tone/meaning.",
    targetWord: "qua",
    targetGlossEn: "to come over / pass by",
    parts: [
      { id: "qu", label: "qu", kind: "spelling" },
      { id: "a", label: "a", kind: "sound" },
    ],
    contrastPromptEn: "What does Má mean here?",
    choices: [
      { id: "visit", label: "qua — come over", glossEn: "visit / pass by" },
      { id: "gift", label: "quà — a gift", glossEn: "present (sắc tone)" },
      { id: "fruit", label: "quả — fruit", glossEn: "different word" },
    ],
    correctId: "visit",
    contrastHintEn: "Tone changes meaning: qua (level) vs quà (sắc, gift).",
    wrongHintEn: "Here Má wrote qua (come over), not quà (gift). Tone mark = meaning.",
    wordAudio: ttsPhrase("qua"),
  },
  reply: {
    promptEn: "Reply that you’ll come — or thank her if she said gift (this thread is visit).",
    tileBank: ["Dạ,", "con", "qua", "tối", "nay.", "cảm", "ơn", "quà"],
    primary: {
      id: "come",
      written: "Dạ, con qua tối nay.",
      glossEn: "Yes, I’ll come over tonight.",
      acceptMeaning: ["dạ con qua tối nay", "con qua tối nay", "dạ con qua"],
    },
    naturalAlts: ["Dạ con qua tối nay", "Con qua tối nay.", "Dạ, con qua."],
    reactionEn: "Má: “Má có quà cho con.” (Now she mentions a gift — quà!)",
    outcomeEn: "You read a visit text and caught qua vs quà.",
  },
  transfer: {
    id: "gift-followup",
    promptEn: "New bubble (no audio first): Má có quà cho con — what is quà?",
    written: "Má có quà cho con",
    glossEn: "Mom has a gift for you",
    decodeTarget: "quà",
    choices: [
      { id: "gift", label: "quà — gift", glossEn: "present" },
      { id: "visit", label: "qua — come over", glossEn: "visit" },
      { id: "fruit", label: "quả — fruit", glossEn: "classifier/fruit" },
    ],
    correctId: "gift",
    wrongHintEn: "quà has sắc — gift. qua without sắc was the visit verb.",
    audio: ttsPhrase("Má có quà cho con"),
  },
  karaokeHref: null,
};

export const FAMILY_INBOX_MISSIONS: InboxMission[] = [DINNER, HEADING_HOME, VISIT_GIFT];

export function listInboxMissions(): InboxMission[] {
  return [...FAMILY_INBOX_MISSIONS].sort((a, b) => a.order - b.order);
}

export function getInboxMission(id: string): InboxMission | undefined {
  return FAMILY_INBOX_MISSIONS.find((m) => m.id === id);
}

export function nextInboxMission(id: string): InboxMission | undefined {
  const sorted = listInboxMissions();
  const idx = sorted.findIndex((m) => m.id === id);
  if (idx < 0) return undefined;
  return sorted[idx + 1];
}

/** NFC + vi lower + collapse spaces for meaning compare. */
export function normalizeInboxReply(raw: string): string {
  return raw
    .normalize("NFC")
    .trim()
    .toLocaleLowerCase("vi")
    .replace(/[.,!?…]+$/g, "")
    .replace(/\s+/g, " ");
}

export function gradeInboxReply(
  mission: InboxMission,
  tiles: string[],
  typed: string,
): { ok: boolean; kind: "script" | "meaning" | "wrong"; tipEn: string | null } {
  const joined = normalizeInboxReply(tiles.join(" "));
  const typedN = normalizeInboxReply(typed);
  const script = normalizeInboxReply(mission.reply.primary.written);
  const meaningPool = [
    script,
    ...(mission.reply.primary.acceptMeaning ?? []).map(normalizeInboxReply),
    ...mission.reply.naturalAlts.map(normalizeInboxReply),
  ];

  if (joined === script || typedN === script) {
    return { ok: true, kind: "script", tipEn: null };
  }
  if (meaningPool.includes(joined) || (typedN && meaningPool.includes(typedN))) {
    return {
      ok: true,
      kind: "meaning",
      tipEn: "Natural reply — meaning accepted (not marked wrong vs the script).",
    };
  }

  // Accent / spelling hints for common misses on dinner mission.
  const attempt = typedN || joined;
  if (mission.id === "dinner-ma" && /\ban\b/.test(attempt) && !/ă/.test(attempt)) {
    return {
      ok: false,
      kind: "wrong",
      tipEn: mission.decode.wrongHintEn,
    };
  }
  if (mission.id === "heading-home" && /\bve\b/.test(attempt)) {
    return {
      ok: false,
      kind: "wrong",
      tipEn: mission.decode.wrongHintEn,
    };
  }
  return {
    ok: false,
    kind: "wrong",
    tipEn: `Target with accents: ${mission.reply.primary.written}`,
  };
}
