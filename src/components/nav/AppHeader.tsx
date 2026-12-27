"use client";

import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { openGetStartedGuide } from "@/components/GetStartedGuide";

/** Shared top bar for the five tab screens. */
export function AppHeader({ title, titleVi, intro }: { title: string; titleVi?: string; intro?: string }) {
  return (
    <header className="mb-5">
      <div className="flex items-center justify-between gap-3">
        <BrandMark />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openGetStartedGuide}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e0d0bc] bg-paper text-base font-semibold text-ink/80"
            aria-label="Help: how ẤMi Viet works"
          >
            ?
          </button>
          <Link
            href="/profile"
            aria-label="Profile and settings"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-coral-deep text-paper shadow-soft"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="12" cy="8.5" r="3.6" stroke="currentColor" strokeWidth="1.9" />
              <path d="M5 20c.8-3.9 3.6-6 7-6s6.2 2.1 7 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </Link>
        </div>
      </div>
      <h1 className="mt-5 font-display text-3xl text-ink">
        {title}
        {titleVi ? (
          <span className="ml-2 text-lg text-ink/75" lang="vi">
            {titleVi}
          </span>
        ) : null}
      </h1>
      {intro ? <p className="mt-1 text-ink/75">{intro}</p> : null}
    </header>
  );
}
