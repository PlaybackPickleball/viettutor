import { Suspense } from "react";
import { KeyboardGuideClient } from "@/components/keyboard/KeyboardGuideClient";

export default function KeyboardSetupPage() {
  return (
    <Suspense fallback={<p className="studio-shell text-ink/50">Opening the typing guide…</p>}>
      <KeyboardGuideClient />
    </Suspense>
  );
}
