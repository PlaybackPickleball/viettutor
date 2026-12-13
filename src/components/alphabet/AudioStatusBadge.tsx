import { audioStatusLabel } from "@/lib/alphabetFoundations/coachHonesty";
import type { AudioReviewStatus } from "@/lib/alphabetFoundations/groups";

export function AudioStatusBadge({ status }: { status: AudioReviewStatus }) {
  const reviewed = status === "native_reviewed";
  return (
    <p
      className={`mt-2 text-xs ${reviewed ? "text-ink/45" : "text-coral/90"}`}
      role="status"
    >
      {audioStatusLabel(status)}
    </p>
  );
}
