import { Suspense } from "react";
import { SingAdminClient } from "./SingAdminClient";

export default function SingAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="studio-shell">
          <p className="mt-10 text-ink/75">Loading admin…</p>
        </div>
      }
    >
      <SingAdminClient />
    </Suspense>
  );
}
