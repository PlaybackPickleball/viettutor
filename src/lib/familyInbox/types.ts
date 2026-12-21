/** Family Inbox / Tin nhắn gia đình — authored fictional chats only. */

export type InboxAudioStatus = "native_reviewed" | "native_unreviewed" | "tts_fallback" | "missing";

export type InboxAudioClip = {
  text: string;
  nativePath: string | null;
  status: InboxAudioStatus;
  /** Trace note for teacher review (file source or TTS). */
  traceNote: string;
};

export type DecodePart = {
  id: string;
  label: string;
  kind: "sound" | "spelling";
};

export type DecodeChoice = {
  id: string;
  label: string;
  glossEn?: string;
};

export type ReplyOption = {
  id: string;
  /** Scripted practice reply (tiles target). */
  written: string;
  glossEn: string;
  /** Natural variants accepted for meaning (normalized). */
  acceptMeaning?: string[];
};

export type ReplyBranch = {
  id: string;
  written: string;
  glossEn: string;
  acceptMeaning: string[];
  reactionEn: string;
  followUpVi?: string;
};

export type UnderstandCheck = {
  promptEn: string;
  choices: { id: string; labelEn: string }[];
  correctId: string;
  explainEn: string;
};

export type InboxMission = {
  id: string;
  order: number;
  titleEn: string;
  titleVi: string;
  durationMin: number;
  /** Fictional contact. */
  fromName: string;
  fromRoleEn: string;
  threadPreviewEn: string;
  /** Incoming message shown as one bubble. */
  incoming: {
    written: string;
    glossEn: string;
    audio: InboxAudioClip;
  };
  /** Open action copy (e.g. Play voice note). */
  openActionEn: string;
  decode: {
    promptEn: string;
    targetWord: string;
    targetGlossEn: string;
    /** Teaching breakdown parts — not every letter. */
    parts: DecodePart[];
    contrastPromptEn: string;
    choices: DecodeChoice[];
    correctId: string;
    /** e.g. a/ă or tone. */
    contrastHintEn: string;
    /** Accent / spelling tip when wrong (e.g. “an” → ă). */
    wrongHintEn: string;
    wordAudio: InboxAudioClip;
  };
  /** Comprehension check before spelling support. */
  understand?: UnderstandCheck;
  reply: {
    promptEn: string;
    tileBank: string[];
    primary: ReplyOption;
    /** Extra natural meaning-accepted replies (not marked wrong vs script). */
    naturalAlts: string[];
    /** Contextually valid replies with their own simulated follow-up. */
    branches?: ReplyBranch[];
    reactionEn: string;
    outcomeEn: string;
  };
  /** Optional delayed transfer (later / next-day pattern). */
  transfer?: {
    id: string;
    promptEn: string;
    written: string;
    glossEn: string;
    /** Only if letter/pattern already taught; else omitted. */
    requiresKnown?: string;
    decodeTarget: string;
    choices: DecodeChoice[];
    correctId: string;
    wrongHintEn: string;
    audio: InboxAudioClip;
  };
  /** Optional karaoke deep link — never blocks mission. */
  karaokeHref?: string | null;
};
