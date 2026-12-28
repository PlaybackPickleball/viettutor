"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { browserStore, loadCourse } from "@/lib/experience/store";
import { continueTarget, loadEnglishProgress } from "@/lib/english/progress";
import { requestScrollRestore, tabTarget } from "@/lib/nav/memory";
import { Icon, type IconName } from "@/components/ui/Icon";
import { isImmersive, TAB_IDS, TAB_ROOT, tabForPath, type TabId } from "@/lib/nav/tabs";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";

const TAB_LABEL: Record<TabId, string> = {
  home: "Home",
  learn: "Learn",
  practice: "Practice",
  translate: "Translate",
  karaoke: "Karaoke",
};

const TAB_ICON: Record<TabId, IconName> = {
  home: "home",
  learn: "learn",
  practice: "practice",
  translate: "translate",
  karaoke: "music",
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
    isImmersive(path) ||
    path.startsWith("/welcome") ||
    (path.startsWith("/keyboard") && course === null) ||
    path.startsWith("/onboarding") ||
    path.startsWith("/en/onboarding") ||
    (course === null && path === "/")
  ) {
    return null;
  }

  const english = ENGLISH_COURSE_ENABLED && (path.startsWith("/en") || course === "vi_to_en");
  const items = english
    ? [
        { href: "/en", label: "Trang chủ", icon: "home" as const, match: (p: string) => p === "/en" },
        {
          href: englishLearn,
          label: "Học",
          icon: "learn" as const,
          match: (p: string) => p.startsWith("/en/lesson"),
        },
        {
          href: "/en/scan",
          label: "Quét",
          icon: "scan" as const,
          match: (p: string) => p.startsWith("/en/scan"),
        },
        {
          href: "/en/sing",
          label: "Hát",
          icon: "music" as const,
          match: (p: string) => p.startsWith("/en/sing"),
        },
        {
          href: "/en/write",
          label: "Viết",
          icon: "write" as const,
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
    <nav aria-label="Primary" className="fixed bottom-0 left-0 right-0 z-40 border-t border-rule bg-paper">
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5">
        {items.map((item) => {
          const active = item.match(path);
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
              className={`flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[0.6875rem] ${
                active
                  ? "bg-coral-soft font-semibold text-coral-ink"
                  : "font-medium text-ink/75 hover:text-ink"
              }`}
            >
              <Icon name={item.icon} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
