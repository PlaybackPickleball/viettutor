"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { browserStore, loadCourse, readTextSize } from "@/lib/experience/store";
import { ENGLISH_COURSE_ENABLED } from "@/lib/experience/englishCourse";

/** Applies saved text size and the UI language of the active course. */
export function TextSizeBoot() {
  const path = usePathname();

  useEffect(() => {
    const store = browserStore();
    const record = loadCourse(store).record;
    document.documentElement.dataset.textSize = readTextSize(store);
    const englishPath =
      ENGLISH_COURSE_ENABLED &&
      (path.startsWith("/en") || path.startsWith("/welcome") || record?.active === "vi_to_en");
    document.documentElement.lang = englishPath ? "vi" : "en";
  }, [path]);

  return null;
}
