/** Local keyboard practice. Never converts Telex keystrokes into Vietnamese. */

export function normalizePracticeAnswer(value: string): string {
  return value.trim().normalize("NFC").toLocaleLowerCase("vi");
}

export function gradeAnPractice(value: string): { ok: boolean; message: string } {
  const answer = normalizePracticeAnswer(value);
  if (answer === "ăn") {
    return { ok: true, message: "Đúng rồi! You typed ăn correctly." };
  }
  if (answer === "awn") {
    return {
      ok: false,
      message: "Still seeing awn? Switch to Vietnamese and check that Telex is selected.",
    };
  }
  if (answer === "an") {
    return { ok: false, message: "Add w after a to make ă. Then type n." };
  }
  return { ok: false, message: "Try a, w, n in that order with Vietnamese Telex active." };
}

export function gradeChaoPractice(value: string): { ok: boolean; message: string } {
  const answer = normalizePracticeAnswer(value);
  if (answer === "chào") {
    return { ok: true, message: "Đúng rồi! You typed chào correctly." };
  }
  if (answer === "chaof") {
    return {
      ok: false,
      message: "Still seeing chaof? Switch to Vietnamese and check that Telex is selected.",
    };
  }
  return { ok: false, message: "Try chào with Vietnamese Telex active." };
}
