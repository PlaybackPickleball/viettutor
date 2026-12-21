/**
 * Tap-to-hear for My Karaoke — prefer reviewed ẤMi Viet vocab / Southern clips,
 * then cloud TTS (signed-in only via /api/tts), then browser synthetic.
 * Never claims melody = spoken tones.
 */

import { nativeAudioAvailable, speakVietnamese, stopSpeaking } from "@/lib/audio";
import { syllableAudioPath } from "@/lib/tones/audio";
import { findVocabByExpression } from "@/lib/vocab/store";
import { listPackWords, vocabNativePathForWord } from "@/lib/vocabulary";
import { lookupLocal } from "@/lib/quickTranslate";

export type MyKaraokeVoiceKind =
  | "reviewed_vocab"
  | "southern_syllable"
  | "synthetic"
  | "unavailable";

export type MyKaraokeVoiceResult = {
  kind: MyKaraokeVoiceKind;
  label: string;
};

export type WordMeaningHit = {
  meaningEn: string;
  source: "saved_vocab" | "pack" | "lexicon" | "line" | "none";
};

const packByVi = (() => {
  let map: Map<string, ReturnType<typeof listPackWords>[number]> | null = null;
  return () => {
    if (!map) {
      map = new Map();
      for (const w of listPackWords()) {
        map.set(w.vi.normalize("NFC").toLocaleLowerCase("vi"), w);
      }
    }
    return map;
  };
})();

export function lookupWordMeaning(
  word: string,
  lineMeaningHint?: string,
): WordMeaningHit {
  const key = word.trim().normalize("NFC");
  if (!key) return { meaningEn: "", source: "none" };

  const saved = findVocabByExpression(key);
  if (saved?.meaningEn) {
    return { meaningEn: saved.meaningEn, source: "saved_vocab" };
  }

  const pack = packByVi().get(key.toLocaleLowerCase("vi"));
  if (pack?.en) return { meaningEn: pack.en, source: "pack" };

  const local = lookupLocal({ text: key, direction: "vi_to_en", context: "neutral" });
  if (local.ok && local.translation) {
    return { meaningEn: local.translation, source: "lexicon" };
  }

  if (lineMeaningHint?.trim()) {
    return { meaningEn: lineMeaningHint.trim(), source: "line" };
  }

  return { meaningEn: "", source: "none" };
}

export async function resolveNativePathForWord(word: string): Promise<string | null> {
  const key = word.trim().normalize("NFC");
  if (!key) return null;
  const pack = packByVi().get(key.toLocaleLowerCase("vi"));
  if (pack) {
    const path = vocabNativePathForWord(pack);
    if (path && (await nativeAudioAvailable(path))) return path;
  }
  const southern = syllableAudioPath("southern", key);
  if (await nativeAudioAvailable(southern)) return southern;
  return null;
}

export async function hearMyKaraokeText(
  text: string,
  opts?: { slow?: boolean },
): Promise<MyKaraokeVoiceResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    return { kind: "unavailable", label: "No voice available for that selection." };
  }

  stopSpeaking();

  const nativePath = await resolveNativePathForWord(trimmed);
  if (nativePath) {
    try {
      await speakVietnamese(trimmed, { nativePath, preferNative: true, slow: opts?.slow });
      const pack = packByVi().get(trimmed.toLocaleLowerCase("vi"));
      return {
        kind: pack ? "reviewed_vocab" : "southern_syllable",
        label: pack
          ? "Reviewed ẤMi Viet vocabulary recording (spoken tones — not the song melody)."
          : "Southern Vietnamese syllable recording (spoken tones — not the song melody).",
      };
    } catch {
      /* fall through */
    }
  }

  // Cloud TTS (signed-in) → browser Web Speech synthetic. Headless / locked-down Safari may still fail.
  try {
    await speakVietnamese(trimmed, { preferNative: false, slow: opts?.slow });
    return {
      kind: "synthetic",
      label:
        "Synthetic voice fallback (spoken tones — not the song melody). Natural TTS needs a signed-in session when configured.",
    };
  } catch {
    return {
      kind: "unavailable",
      label:
        "No voice available right now on this device (no reviewed clip, and synthetic speech failed). Karaoke still works.",
    };
  }
}

export { stopSpeaking as stopMyKaraokeVoice };
