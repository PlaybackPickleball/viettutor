import { Suspense } from "react";
import { KeyboardSetupClient } from "@/components/keyboard/KeyboardSetupClient";

export default function KeyboardSetupPage() {
  return (
    <Suspense fallback={<p className="studio-shell text-ink/50">Loading keyboard setup…</p>}>
      <KeyboardSetupClient />
    </Suspense>
  );
}
