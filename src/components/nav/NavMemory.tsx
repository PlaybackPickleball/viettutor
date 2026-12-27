"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { recordScroll, recordVisit, requestScrollRestore, takeScrollRestore } from "@/lib/nav/memory";

/** Remembers the last screen and scroll in each tab. Renders nothing. */
export function NavMemory() {
  const path = usePathname();

  useEffect(() => {
    const url = `${path}${window.location.search}`;
    recordVisit(url);

    const saved = takeScrollRestore(url);
    // The map opens on the current lesson instead.
    const y = path === "/learn" ? null : saved;
    let frame = 0;
    if (y) {
      // Screens read saved progress after mount, so wait until the page is tall enough.
      const startedAt = performance.now();
      const settle = () => {
        window.scrollTo(0, y);
        if (Math.abs(window.scrollY - y) > 2 && performance.now() - startedAt < 1500) {
          frame = requestAnimationFrame(settle);
        }
      };
      frame = requestAnimationFrame(settle);
    }

    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (window.location.pathname === path) recordScroll(url, window.scrollY);
      }, 120);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [path]);

  useEffect(() => {
    const onPop = () => requestScrollRestore(`${window.location.pathname}${window.location.search}`);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return null;
}
