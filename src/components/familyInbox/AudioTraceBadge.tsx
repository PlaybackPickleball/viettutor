import type { InboxAudioStatus } from "@/lib/familyInbox/types";

const LABEL: Record<InboxAudioStatus, string> = {
  native_reviewed: "Teacher-reviewed Southern clip",
  native_unreviewed: "Native clip · pending Southern teacher review",
  tts_fallback: "TTS fallback · not a verified teaching take",
  missing: "Audio missing",
};

export function AudioTraceBadge({
  status,
  traceNote,
}: {
  status: InboxAudioStatus;
  traceNote?: string;
}) {
  return (
    <p className={`mt-2 text-xs ${status === "native_reviewed" ? "text-ink/45" : "text-coral/90"}`} role="status">
      {LABEL[status]}
      {traceNote ? <span className="mt-0.5 block text-ink/40">{traceNote}</span> : null}
    </p>
  );
}
