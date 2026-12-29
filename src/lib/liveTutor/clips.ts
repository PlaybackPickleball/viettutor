/** In-memory clips from the conversation just finished. Nothing is written to disk. */

export type LineClip = { id: string; who: "tutor" | "learner"; url: string };

let clips: LineClip[] = [];

export function rememberClip(clip: LineClip) {
  const previous = clips.find((c) => c.id === clip.id);
  if (previous) URL.revokeObjectURL(previous.url);
  clips = [...clips.filter((c) => c.id !== clip.id), clip];
}

export function holdClips(next: LineClip[]) {
  const keep = new Set(next.map((c) => c.url));
  for (const clip of clips) if (!keep.has(clip.url)) URL.revokeObjectURL(clip.url);
  clips = next;
}

export function heldClips(): LineClip[] {
  return clips;
}

export function clipFor(id: string): LineClip | undefined {
  return clips.find((c) => c.id === id);
}

export async function playClip(url: string, slow = false): Promise<void> {
  const audio = new Audio(url);
  audio.playbackRate = slow ? 0.75 : 1;
  audio.preservesPitch = true;
  await audio.play();
  await new Promise<void>((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("clip"));
  });
}
