import { Suspense } from "react";
import { ReadClient } from "./ReadClient";

export default function ReadPage() {
  return (
    <Suspense
      fallback={
        <div className="studio-shell">
          <p className="mt-10 text-ink/75">Loading…</p>
        </div>
      }
    >
      <ReadClient />
    </Suspense>
  );
}
