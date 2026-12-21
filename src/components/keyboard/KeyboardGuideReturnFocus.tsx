"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const RETURN_KEY = "ami-lingua.keyboard-guide-return";

export function rememberKeyboardGuideReturn(path: string) {
  try {
    sessionStorage.setItem(RETURN_KEY, path);
  } catch {
    /* return path is optional */
  }
}

export function KeyboardGuideReturnFocus() {
  const path = usePathname();

  useEffect(() => {
    let target = "";
    try {
      target = sessionStorage.getItem(RETURN_KEY) ?? "";
    } catch {
      return;
    }
    if (!target || target !== path) return;
    const entry = document.querySelector<HTMLElement>("[data-keyboard-guide-entry]");
    entry?.focus();
    try {
      sessionStorage.removeItem(RETURN_KEY);
    } catch {
      /* ignore */
    }
  }, [path]);

  return null;
}
