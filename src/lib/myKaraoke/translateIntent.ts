const PREFIX = "ami-lingua.my-karaoke-translate-intent:";

export function rememberTranslateConsent(songId: string): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(`${PREFIX}${songId}`, "1");
}

export function takeTranslateConsent(songId: string): boolean {
  if (typeof window === "undefined") return false;
  const key = `${PREFIX}${songId}`;
  const hit = sessionStorage.getItem(key) === "1";
  if (hit) sessionStorage.removeItem(key);
  return hit;
}
