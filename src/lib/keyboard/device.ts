export type KeyboardDevice = "iphone" | "android" | "desktop";

/** Suggest a device from the browser. Manual choice always wins. */
export function suggestKeyboardDevice(
  userAgent: string,
  platform = "",
  maxTouchPoints = 0,
): KeyboardDevice {
  const ua = userAgent || "";
  if (/iPhone|iPod/i.test(ua)) return "iphone";
  if (/iPad/i.test(ua) || (platform === "MacIntel" && maxTouchPoints > 1)) return "iphone";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}
