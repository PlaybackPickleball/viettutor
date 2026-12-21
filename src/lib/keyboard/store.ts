import type { KeyboardDevice } from "./device";

export type KeyboardSetupStatus = "new" | "skipped" | "already" | "tested";

export type KeyboardSetupRecord = {
  version: 1;
  status: KeyboardSetupStatus;
  device: KeyboardDevice | null;
  step: number;
  view: "device" | "steps" | "ready" | "test" | "desktop";
  awaitingReturn: boolean;
  updatedAt: string;
};

const KEY = "ami-lingua.vi-keyboard.v1";

export function defaultKeyboardSetup(): KeyboardSetupRecord {
  return {
    version: 1,
    status: "new",
    device: null,
    step: 0,
    view: "device",
    awaitingReturn: false,
    updatedAt: new Date().toISOString(),
  };
}

export function loadKeyboardSetup(): KeyboardSetupRecord {
  if (typeof window === "undefined") return defaultKeyboardSetup();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultKeyboardSetup();
    const parsed = JSON.parse(raw) as Partial<KeyboardSetupRecord>;
    const device =
      parsed.device === "iphone" || parsed.device === "android" || parsed.device === "desktop"
        ? parsed.device
        : null;
    const status: KeyboardSetupStatus =
      parsed.status === "skipped" || parsed.status === "already" || parsed.status === "tested"
        ? parsed.status
        : "new";
    const view =
      parsed.view === "steps" ||
      parsed.view === "ready" ||
      parsed.view === "test" ||
      parsed.view === "desktop"
        ? parsed.view
        : "device";
    return {
      version: 1,
      status,
      device,
      step: typeof parsed.step === "number" && parsed.step >= 0 ? parsed.step : 0,
      view,
      awaitingReturn: Boolean(parsed.awaitingReturn),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return defaultKeyboardSetup();
  }
}

export function saveKeyboardSetup(record: KeyboardSetupRecord) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    KEY,
    JSON.stringify({ ...record, version: 1, updatedAt: new Date().toISOString() }),
  );
}

export function keyboardSetupSettled(record = loadKeyboardSetup()): boolean {
  return record.status === "skipped" || record.status === "already" || record.status === "tested";
}

export function safeKeyboardNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  return raw;
}
