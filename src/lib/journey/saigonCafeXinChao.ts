/**
 * Saigon café pilot — grading + copy for /learn/u1-l01 only.
 * Target form is full accented “Xin chào” (NFC). No invented pronunciation scores.
 */

export const SAIGON_CAFE_LESSON_ID = "u1-l01";
export const SAIGON_CAFE_NEXT_LESSON_ID = "u1-l02";
export const SAIGON_CAFE_GREETING = "Xin chào";
export const SAIGON_CAFE_SING_HREF = "/sing/xin-chao-moi-ngay";

export type XinChaoGrade = {
  ok: boolean;
  /** Specific coaching when words are right but tone mark missing. */
  hint: string | null;
};

function normalizeGreeting(raw: string): string {
  return raw.normalize("NFC").trim().toLocaleLowerCase("vi").replace(/\s+/g, " ");
}

function stripMarks(raw: string): string {
  return raw.normalize("NFD").replace(/\p{M}/gu, "");
}

/** Grade a typed or assembled greeting. Undo/retry is free — no score penalty. */
export function gradeXinChaoGreeting(input: string): XinChaoGrade {
  const nfc = normalizeGreeting(input);
  if (!nfc) {
    return { ok: false, hint: "Tap the word tiles, or type the greeting." };
  }
  if (nfc === "xin chào") {
    return { ok: true, hint: null };
  }
  const stripped = stripMarks(nfc).replace(/\s+/g, " ");
  if (stripped === "xin chao" || stripped.replace(/\s/g, "") === "xinchao") {
    return {
      ok: false,
      hint: "You have the right words. Add the huyền mark: chào.",
    };
  }
  if (nfc === "chào" || stripped === "chao") {
    return { ok: false, hint: "Almost — start with Xin, then chào." };
  }
  if (nfc === "xin" || stripped === "xin") {
    return { ok: false, hint: "Add chào after Xin." };
  }
  return {
    ok: false,
    hint: "Try again — build Xin + chào (full accents).",
  };
}

/** Tile bank for build + challenge (tap + keyboard; not drag-only). */
export function xinChaoTileBank(seed = 1): string[] {
  const base = ["Xin", "chào", "Cảm", "ba"];
  // Deterministic shuffle for tests / SSR-safe first paint.
  const out = [...base];
  let s = seed % 2147483647;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function tilesMatchGreeting(tiles: string[]): boolean {
  return gradeXinChaoGreeting(tiles.join(" ")).ok;
}
