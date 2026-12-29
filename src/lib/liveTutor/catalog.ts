import { QT_ADDRESSEE_OPTIONS } from "@/lib/quickTranslate/addressee";
import type { TranslateContext } from "@/lib/quickTranslate/types";

export type Phrase = { vi: string; en: string };

export const TUTORS = [
  { id: "female", label: "Female tutor", portrait: "/tutor/female.webp" },
  { id: "male", label: "Male tutor", portrait: "/tutor/male.webp" },
] as const;
export type TutorId = (typeof TUTORS)[number]["id"];

export const LEVELS = [
  { id: "beginner", label: "Beginner", hint: "Short, slow phrases with English help." },
  { id: "heritage", label: "Heritage Learner", hint: "You understand more than you can say." },
  { id: "conversational", label: "Conversational", hint: "Mostly Vietnamese, at a natural pace." },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];

export const CORRECTIONS = [
  { id: "gentle", label: "Gentle", hint: "Only the mistakes that change the meaning." },
  { id: "balanced", label: "Balanced", hint: "Helpful fixes without stopping the flow." },
  { id: "detailed", label: "Detailed", hint: "More fixes and a short reason for each." },
] as const;
export type CorrectionId = (typeof CORRECTIONS)[number]["id"];

export type TalkMode = "hands_free" | "push_to_talk" | "typed";
export const TALK_MODES: readonly TalkMode[] = ["hands_free", "push_to_talk", "typed"];

export type ScenarioId = "free" | "home" | "cafe" | "market" | "saigon" | "lesson";

export type Scenario = {
  id: ScenarioId;
  title: string;
  titleVi: string;
  blurb: string;
  goal: string;
  art: string;
  /** Relationships the learner must choose from before starting. Null when none is needed. */
  roles: readonly TranslateContext[] | null;
  vocabulary: Phrase[];
};

const GUEST_ROLES = ["chi", "anh", "em", "polite"] as const;

export const SCENARIOS: readonly Scenario[] = [
  {
    id: "free",
    title: "Free Talk",
    titleVi: "Trò chuyện tự do",
    blurb: "Ask anything and practice natural conversation.",
    goal: "Hold a short back-and-forth about a topic you choose.",
    art: "/journey/lotus.webp",
    roles: null,
    vocabulary: [
      { vi: "Cái này tiếng Việt nói sao?", en: "How do you say this in Vietnamese?" },
      { vi: "Cái này nghĩa là gì?", en: "What does this mean?" },
      { vi: "Bạn nói chậm lại được không?", en: "Can you speak more slowly?" },
      { vi: "Tôi hiểu rồi.", en: "I understand now." },
      { vi: "Bạn nói lại được không?", en: "Can you repeat that?" },
    ],
  },
  {
    id: "home",
    title: "At Home",
    titleVi: "Ở nhà",
    blurb: "Talk to Má or Ba about your day.",
    goal: "Tell them how your day went and ask about theirs.",
    art: "/journey/home.webp",
    roles: ["mother", "father"],
    vocabulary: [
      { vi: "hôm nay", en: "today" },
      { vi: "buổi sáng", en: "morning" },
      { vi: "vui", en: "happy" },
      { vi: "ăn", en: "eat" },
      { vi: "về", en: "return / go home" },
    ],
  },
  {
    id: "cafe",
    title: "Vietnamese Café",
    titleVi: "Quán cà phê",
    blurb: "Order coffee, customize it and ask the price.",
    goal: "Order a drink, change one thing about it, and ask how much it costs.",
    art: "/journey/cafe.webp",
    roles: GUEST_ROLES,
    vocabulary: [
      { vi: "Cho tôi một ly cà phê sữa đá.", en: "One iced Vietnamese milk coffee, please." },
      { vi: "Cái này bao nhiêu tiền?", en: "How much is this?" },
      { vi: "nước", en: "water" },
      { vi: "sữa", en: "milk" },
      { vi: "Tính tiền giúp tôi.", en: "The bill, please." },
    ],
  },
  {
    id: "market",
    title: "At the Market",
    titleVi: "Đi chợ",
    blurb: "Ask about products, prices and quantities.",
    goal: "Ask the price of something and buy a chosen amount.",
    art: "/journey/market.webp",
    roles: GUEST_ROLES,
    vocabulary: [
      { vi: "trái cây", en: "fruit" },
      { vi: "rau", en: "vegetables" },
      { vi: "mua", en: "buy" },
      { vi: "Bao nhiêu tiền?", en: "How much?" },
      { vi: "Bớt chút được không?", en: "Can you lower the price a little?" },
      { vi: "Tôi lấy cái này.", en: "I'll take this one." },
    ],
  },
  {
    id: "saigon",
    title: "Around Saigon",
    titleVi: "Dạo Sài Gòn",
    blurb: "Ask directions, introduce yourself and make plans.",
    goal: "Introduce yourself, ask the way somewhere, and suggest a plan.",
    art: "/journey/saigon.webp",
    roles: ["friend", "chi", "anh", "em", "polite"],
    vocabulary: [
      { vi: "Rất vui được gặp bạn.", en: "Nice to meet you." },
      { vi: "Chỗ này ở đâu?", en: "Where is this place?" },
      { vi: "Đi thẳng.", en: "Go straight." },
      { vi: "Còn bao xa?", en: "How much farther?" },
      { vi: "ngày mai", en: "tomorrow" },
    ],
  },
  {
    id: "lesson",
    title: "Lesson Practice",
    titleVi: "Ôn bài",
    blurb: "Use the words and sentences from a lesson you finished.",
    goal: "Use several of this lesson’s words or sentences in conversation.",
    art: "/journey/karaoke.webp",
    roles: null,
    vocabulary: [],
  },
];

export function scenarioById(id: unknown): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export function tutorById(id: unknown) {
  return TUTORS.find((t) => t.id === id);
}

export function roleOptions(scenario: Scenario) {
  return QT_ADDRESSEE_OPTIONS.filter((o) => scenario.roles?.includes(o.id));
}

/** The learner says how they should be addressed only where it changes the pronouns. */
export function needsSelfRole(role: TranslateContext | null | undefined): boolean {
  return role === "em";
}

export type SelfRole = "anh" | "chi";
export const SELF_ROLES = [
  { id: "chi", label: "Chị" },
  { id: "anh", label: "Anh" },
] as const;

export type SessionSetup = {
  tutor: TutorId;
  level: LevelId;
  correction: CorrectionId;
  scenario: ScenarioId;
  mode: TalkMode;
  role?: TranslateContext;
  selfRole?: SelfRole;
  lessonId?: string;
};

/** Accepts only known choices. Anything else from the request is dropped. */
export function parseSetup(raw: unknown): SessionSetup | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const tutor = tutorById(r.tutor)?.id;
  const level = LEVELS.find((l) => l.id === r.level)?.id;
  const correction = CORRECTIONS.find((c) => c.id === r.correction)?.id;
  const scenario = scenarioById(r.scenario);
  const mode = TALK_MODES.find((m) => m === r.mode);
  if (!tutor || !level || !correction || !scenario || !mode) return null;
  const setup: SessionSetup = { tutor, level, correction, scenario: scenario.id, mode };
  if (scenario.roles) {
    const role = scenario.roles.find((x) => x === r.role);
    if (!role) return null;
    setup.role = role;
    if (needsSelfRole(role)) {
      const self = SELF_ROLES.find((s) => s.id === r.selfRole)?.id;
      if (!self) return null;
      setup.selfRole = self;
    }
  }
  if (scenario.id === "lesson") {
    if (typeof r.lessonId !== "string" || !/^[a-z0-9-]{1,40}$/.test(r.lessonId)) return null;
    setup.lessonId = r.lessonId;
  }
  return setup;
}
