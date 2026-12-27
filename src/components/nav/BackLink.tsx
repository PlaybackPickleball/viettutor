"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cameFrom, requestScrollRestore } from "@/lib/nav/memory";

type Props = {
  /** The parent screen. Used even when the page was opened from a direct link. */
  href: string;
  label: string;
  className?: string;
};

export function BackLink({ href, label, className }: Props) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className={`-ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-medium text-ink/80 hover:bg-paper ${className ?? ""}`}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        requestScrollRestore(href);
        if (!cameFrom(href)) return;
        event.preventDefault();
        router.back();
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="m14.5 5-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </Link>
  );
}
