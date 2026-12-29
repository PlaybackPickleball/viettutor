/** Five tabs, which screens belong to each, and where Back goes. */

export const TAB_IDS = ["home", "learn", "practice", "translate", "karaoke"] as const;
export type TabId = (typeof TAB_IDS)[number];

export const TAB_ROOT: Record<TabId, string> = {
  home: "/",
  learn: "/learn",
  practice: "/practice",
  translate: "/translate",
  karaoke: "/sing",
};

/** Checked in order, so the narrower path comes first. */
const TAB_PREFIXES: [string, TabId][] = [
  ["/danh-van/review", "practice"],
  ["/vocab/pack/review", "practice"],
  ["/vocab/pack", "learn"],
  ["/vocab", "practice"],
  ["/practice", "practice"],
  ["/hear-write", "practice"],
  ["/scan", "practice"],
  ["/studio", "practice"],
  ["/keyboard", "practice"],
  ["/learn", "learn"],
  ["/family-inbox", "learn"],
  ["/alphabet", "learn"],
  ["/danh-van", "learn"],
  ["/dau-thanh", "learn"],
  ["/tones", "learn"],
  ["/sentences", "learn"],
  ["/translate", "translate"],
  ["/sing", "karaoke"],
];

function under(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** A lesson or player fills the screen: no tab bar, and Back leads out. */
const IMMERSIVE = [
  /^\/alphabet\/(g|practice)\//,
  /^\/alphabet\/placement$/,
  /^\/learn\/./,
  /^\/danh-van\/(path\/|lesson\/|review$)/,
  /^\/dau-thanh\/./,
  /^\/vocab\/pack\/./,
  /^\/sentences\/[^/]+\/./,
  /^\/family-inbox\/m\//,
  /^\/hear-write$/,
  /^\/studio\//,
  /^\/practice\/tutor\/live$/,
  /^\/sing\/my\/./,
  /^\/sing\/(?!my$|admin)[^/]+$/,
];

export function isImmersive(path: string): boolean {
  return IMMERSIVE.some((pattern) => pattern.test(path));
}

/** Null for screens outside the tabs, such as Profile. */
export function tabForPath(path: string): TabId | null {
  if (path === "/") return "home";
  return TAB_PREFIXES.find(([prefix]) => under(path, prefix))?.[1] ?? null;
}
