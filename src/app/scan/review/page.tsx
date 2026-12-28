import { Suspense } from "react";
import { ReviewClient } from "./ReviewClient";

export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="studio-shell">
          <p className="mt-10 text-ink/75">Loading…</p>
        </div>
      }
    >
      <ReviewClient />
    </Suspense>
  );
}
