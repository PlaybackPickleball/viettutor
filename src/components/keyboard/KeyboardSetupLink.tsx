"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Small permanent entry from a typing exercise back to keyboard setup. */
export function KeyboardSetupLink() {
  const pathname = usePathname() || "/";
  const from = pathname.startsWith("/keyboard") ? "/" : pathname;
  return (
    <Link
      href={`/keyboard?from=${encodeURIComponent(from)}`}
      data-keyboard-guide-entry=""
      aria-label="Keyboard setup"
      title="Keyboard setup"
      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-soft text-ink ring-1 ring-[#e8d9c8]"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="2.5" y="6" width="19" height="12" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
        <path
          d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7.5 14h9"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </Link>
  );
}
