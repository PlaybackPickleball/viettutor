"use client";

import { Icon } from "@/components/ui/Icon";
import { speakVietnamese, stopSpeaking } from "@/lib/audio";
import { clipFor, playClip } from "@/lib/liveTutor/clips";

const SMALL = "teacher-btn-secondary !min-h-11 !gap-1.5 !px-2.5 !py-1.5 !text-sm";

export function LineReplay({
  id,
  text,
  nativePath,
}: {
  id?: string;
  text: string;
  nativePath?: string | null;
}) {
  const play = async (slow: boolean) => {
    stopSpeaking();
    const clip = id ? clipFor(id) : undefined;
    if (clip) {
      try {
        await playClip(clip.url, slow);
        return;
      } catch {
        /* Fall through to the spoken phrase. */
      }
    }
    await speakVietnamese(text, {
      slow,
      nativePath: nativePath ?? undefined,
      preferNative: Boolean(nativePath),
      deviceVoice: true,
    }).catch(() => undefined);
  };

  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      <button type="button" className={SMALL} aria-label={`Replay ${text}`} onClick={() => void play(false)}>
        <Icon name="sound" size={16} />
        Replay
      </button>
      <button type="button" className={SMALL} aria-label={`Replay slowly ${text}`} onClick={() => void play(true)}>
        <Icon name="repeat" size={16} />
        Slower
      </button>
    </div>
  );
}
