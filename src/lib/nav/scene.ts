import type { Scene } from "@/components/ui/HeroArt";

/** Checked in order, so the narrower path comes first. */
const SCENES: [RegExp, Scene | null][] = [
  [/^\/learn\/level/, "home"],
  [/^\/practice\/tutor/, null],
  [/^\/(profile|settings|keyboard)/, null],
  [/^\/(danh-van\/review|vocab\/pack\/review)/, "practice"],
  [/^\/(scan|vocab\/pack)/, "translate"],
  [/^\/(vocab|hear-write|studio|practice|dau-thanh)/, "practice"],
  [/^\/family-inbox/, "family"],
  [/^\/sing\/my\/new/, "karaoke"],
  [/^\/sing\/(?!my)[^/]+/, "player"],
  [/^\/sing/, "karaoke"],
];

/** The companion picture for a screen. Null for tools that need the room. */
export function sceneForPath(path: string): Scene | null {
  const match = SCENES.find(([pattern]) => pattern.test(path));
  return match ? match[1] : "lesson";
}
