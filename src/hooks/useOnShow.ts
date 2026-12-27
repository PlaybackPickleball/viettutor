import { useEffect, useRef } from "react";

/** Runs on mount and whenever the learner comes back to this page. */
export function useOnShow(run: () => void) {
  const latest = useRef(run);
  latest.current = run;

  useEffect(() => {
    latest.current();
    const onVisible = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) latest.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);
}
