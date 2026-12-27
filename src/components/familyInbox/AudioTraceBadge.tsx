import type { InboxAudioStatus } from "@/lib/familyInbox/types";

const LABEL: Record<InboxAudioStatus, string> = {
  native_reviewed: "Recorded voice, checked by a teacher",
  native_unreviewed: "Recorded voice",
  tts_fallback: "Synthetic voice",
  missing: "Audio not available",
};

export function AudioTraceBadge({
  status,
  traceNote: _traceNote,
}: {
  status: InboxAudioStatus;
  traceNote?: string;
}) {
  void _traceNote;
  return (
    <p className={`mt-2 text-xs text-ink/75`} role="status">
      {LABEL[status]}
    </p>
  );
}
