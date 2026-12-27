import { audioStatusLabel } from "@/lib/alphabetFoundations/coachHonesty";
import type { AudioReviewStatus } from "@/lib/alphabetFoundations/groups";

export function AudioStatusBadge({ status }: { status: AudioReviewStatus }) {
  return (
    <p className="mt-2 text-xs text-ink/75">{audioStatusLabel(status)}</p>
  );
}
