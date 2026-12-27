import type { InboxAudioStatus } from "@/lib/familyInbox/types";

const LABEL: Record<InboxAudioStatus, string> = {
  native_reviewed: "Teacher-reviewed Southern clip",
  native_unreviewed: "Native clip · pending Southern teacher review",
  tts_fallback: "Synthetic voice",
  missing: "Audio missing",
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
    <p className={`mt-2 text-xs ${status === "native_reviewed" ? "text-ink/75" : "text-coral-ink"}`} role="status">
      {LABEL[status]}
    </p>
  );
}
