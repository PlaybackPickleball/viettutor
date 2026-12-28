"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cameFrom, requestScrollRestore } from "@/lib/nav/memory";
import { tabForPath } from "@/lib/nav/tabs";

type Props = {
  /** The parent screen. Used even when the page was opened from a direct link. */
  href: string;
  label: string;
  className?: string;
};

export function BackLink({ href, label, className }: Props) {
  const router = useRouter();
  const [fromMap, setFromMap] = useState(false);

  // A lesson opened from the journey map goes back to the map, not to its subject page.
  useEffect(() => setFromMap(tabForPath(href) === "learn" && cameFrom("/learn")), [href]);
  const target = fromMap ? "/learn" : href;

  return (
    <Link
      href={target}
      aria-label={`Back to ${fromMap ? "Learn" : label}`}
      className={`-ml-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-soft ${className ?? ""}`}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        requestScrollRestore(target);
        if (!cameFrom(target)) return;
        event.preventDefault();
        router.back();
      }}
    >
      <Icon name="back" size={22} />
    </Link>
  );
}
