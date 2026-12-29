import { getPackLesson, packLessonWords } from "@/lib/vocabulary";
import type { ScenarioId } from "./catalog";
import { practiceLesson } from "./lessons";

export type ConversationOffer = {
  href: string;
  label: string;
  scenario: ScenarioId;
  role?: "mother" | "father";
};

const FAMILY_WORDS = new Set(["má", "ba", "mẹ", "bố", "con", "anh", "chị", "em", "gia đình", "ông", "bà"]);

export function lessonHref(id: string): string {
  if (id.startsWith("u4-")) return `/vocab/pack/${id}`;
  if (id.startsWith("s-")) return `/sentences/${id}`;
  if (id.startsWith("dinner-") || id.startsWith("heading-") || id.startsWith("visit-")) return `/family-inbox/m/${id}`;
  return `/learn/${id}`;
}

function familyOffer(role: "mother" | "father" = "mother"): ConversationOffer {
  return {
    href: `/practice/tutor/scenarios?offer=home&role=${role}`,
    label: role === "father" ? "Talk with Ba" : "Talk with Má",
    scenario: "home",
    role,
  };
}

/** A matching conversation after a journey or family lesson, when one fits. */
export function conversationOffer(lessonId: string | undefined | null): ConversationOffer | null {
  if (!lessonId) return null;
  if (lessonId === "dinner-ma" || lessonId === "heading-home" || lessonId === "visit-gift") return familyOffer("mother");

  const pack = getPackLesson(lessonId);
  if (pack) {
    const words = packLessonWords(pack);
    const family = [...words.neu, ...words.review].some((w) => FAMILY_WORDS.has(w.vi.toLocaleLowerCase("vi")));
    if (family || pack.categoryHint?.toLocaleLowerCase("en").includes("family")) return familyOffer("mother");
  }

  if (lessonId === "u1-l05") {
    return { href: "/practice/tutor/scenarios?offer=cafe", label: "Order at a café", scenario: "cafe" };
  }
  if (lessonId === "u1-l08") {
    return { href: "/practice/tutor/scenarios?offer=free", label: "Try a short conversation", scenario: "free" };
  }
  if (practiceLesson(lessonId) && (lessonId.startsWith("s-") || lessonId.startsWith("u1-"))) {
    return { href: `/practice/tutor/scenarios?lesson=${lessonId}`, label: "Use this lesson in conversation", scenario: "lesson" };
  }
  return null;
}
