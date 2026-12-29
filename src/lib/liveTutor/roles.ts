import type { TranslateContext } from "@/lib/quickTranslate/types";
import type { SessionSetup } from "./catalog";

export type Roles = { you: string; me: string; tutorIs: string; learnerIs: string };

export function rolesFor(role: TranslateContext, self?: "anh" | "chi"): Roles {
  switch (role) {
    case "mother":
      return { you: "Má", me: "con", tutorIs: "Má (the learner's mother)", learnerIs: "Má's child" };
    case "father":
      return { you: "Ba", me: "con", tutorIs: "Ba (the learner's father)", learnerIs: "Ba's child" };
    case "chi":
      return { you: "chị", me: "em", tutorIs: "an older woman called chị", learnerIs: "the younger person, em" };
    case "anh":
      return { you: "anh", me: "em", tutorIs: "an older man called anh", learnerIs: "the younger person, em" };
    case "em": {
      const me = self === "anh" ? "anh" : "chị";
      return { you: "em", me, tutorIs: "the younger person, em", learnerIs: `the older person, ${me}` };
    }
    default:
      return role === "friend"
        ? { you: "bạn", me: "mình", tutorIs: "the learner's friend", learnerIs: "your friend" }
        : { you: "bạn", me: "mình", tutorIs: "a polite speaker", learnerIs: "another polite speaker" };
  }
}

/** How the tutor refers to itself and to the learner. */
export function tutorPronouns(setup: SessionSetup): { self: string; listener: string; learnerSelf: string } {
  const r = setup.role ? rolesFor(setup.role, setup.selfRole) : null;
  if (!r || r.you === "bạn") return { self: "mình", listener: "bạn", learnerSelf: "mình" };
  return { self: r.you, listener: r.me, learnerSelf: r.me };
}
