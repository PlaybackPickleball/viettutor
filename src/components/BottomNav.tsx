"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { browserStore, loadCourse } from "@/lib/experience/store";
import { continueTarget, loadEnglishProgress } from "@/lib/english/progress";
import { requestScrollRestore, tabTarget } from "@/lib/nav/memory";
import { TAB_IDS, TAB_ROOT, tabForPath, type TabId } from "@/lib/nav/tabs";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";

function SingIcon({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 18V6l10-2v12"
        stroke={active ? "#a24220" : "currentColor"}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="18" r="2.5" stroke={active ? "#a24220" : "currentColor"} strokeWidth="1.8" />
      <circle cx="17" cy="16" r="2.5" stroke={active ? "#a24220" : "currentColor"} strokeWidth="1.8" />
    </svg>
  );
}

const TAB_LABEL: Record<TabId, string> = {
  home: "Home",
  learn: "Learn",
  practice: "Practice",
  translate: "Translate",
  karaoke: "Karaoke",
};

const TAB_ICON: Record<TabId, typeof HomeIcon> = {
  home: HomeIcon,
  learn: LearnIcon,
  practice: PracticeIcon,
  translate: TranslateIcon,
  karaoke: SingIcon,
};

export function BottomNav() {
  const path = usePathname();
  const router = useRouter();
  const [englishLearn, setEnglishLearn] = useState("/en/lesson/d01");
  const [course, setCourse] = useState<"loading" | "en_to_vi" | "vi_to_en" | null>("loading");

  useEffect(() => {
    const record = loadCourse(browserStore()).record;
    setCourse(record?.active ?? null);
    const next = continueTarget(loadEnglishProgress(browserStore()));
    setEnglishLearn(`/en/lesson/${next.lessonId}`);
  }, [path]);

  if (
    path.startsWith("/welcome") ||
    (path.startsWith("/keyboard") && course === null) ||
    path.startsWith("/onboarding") ||
    path.startsWith("/en/onboarding") ||
    (course === null && path === "/")
  ) {
    return null;
  }

  const english =
    ENGLISH_COURSE_ENABLED && (path.startsWith("/en") || course === "vi_to_en");
  const items = english
    ? [
        { href: "/en", label: "Trang chủ", icon: HomeIcon, match: (p: string) => p === "/en" },
        {
          href: englishLearn,
          label: "Học",
          icon: LearnIcon,
          match: (p: string) => p.startsWith("/en/lesson"),
        },
        {
          href: "/en/scan",
          label: "Quét",
          icon: ScanIcon,
          match: (p: string) => p.startsWith("/en/scan"),
        },
        {
          href: "/en/sing",
          label: "Hát",
          icon: SingIcon,
          match: (p: string) => p.startsWith("/en/sing"),
        },
        {
          href: "/en/write",
          label: "Viết",
          icon: WriteIcon,
          match: (p: string) => p.startsWith("/en/write"),
        },
      ]
    : TAB_IDS.map((id) => ({
        href: TAB_ROOT[id],
        label: TAB_LABEL[id],
        icon: TAB_ICON[id],
        tab: id,
        match: (p: string) => tabForPath(p) === id,
      }));

  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#e8d9c8] bg-paper/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-0.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5">
        {items.map((item) => {
          const active = item.match(path);
          const Icon = item.icon;
          const tab = "tab" in item ? item.tab : null;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={(event) => {
                if (!tab || event.metaKey || event.ctrlKey || event.shiftKey) return;
                const target = tabTarget(tab, path);
                if (target === item.href) return;
                event.preventDefault();
                requestScrollRestore(target);
                router.push(target);
              }}
              className={`flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-xs ${
                active ? "bg-coral/15 font-semibold text-coral-ink" : "text-ink/80 hover:text-ink"
              }`}
            >
              <Icon active={active} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function HomeIcon({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
        stroke={active ? "#a24220" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LearnIcon({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 6.5C8 5 12 5 12 5s4 0 8 1.5V18s-4-1-8-1-8 1-8 1V6.5Z"
        stroke={active ? "#a24220" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 5v12" stroke={active ? "#a24220" : "currentColor"} strokeWidth="1.8" />
    </svg>
  );
}

function TranslateIcon({ active }: { active?: boolean }) {
  const stroke = active ? "#a24220" : "currentColor";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 6h9M8.5 6c0 4.5-2 7.5-5 9"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M6 11.5c1.6 1.8 3.6 3 6 3.5"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M13 18.5 16.2 11h1.1L20.5 18.5M14.2 16h5.1"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PracticeIcon({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 4v4M12 16v4M4 12h4M16 12h4"
        stroke={active ? "#a24220" : "currentColor"}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="3.2" stroke={active ? "#a24220" : "currentColor"} strokeWidth="1.8" />
    </svg>
  );
}

function ScanIcon({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 8V5a1 1 0 0 1 1-1h3M20 8V5a1 1 0 0 0-1-1h-3M4 16v3a1 1 0 0 0 1 1h3M20 16v3a1 1 0 0 1-1 1h-3"
        stroke={active ? "#a24220" : "currentColor"}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M3 12h18" stroke={active ? "#a24220" : "currentColor"} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function WriteIcon({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z"
        stroke={active ? "#a24220" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M13.5 6.5 17.5 10.5" stroke={active ? "#a24220" : "currentColor"} strokeWidth="1.8" />
    </svg>
  );
}
