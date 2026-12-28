"use client";

import { useState, type ComponentType } from "react";

/** Gives a lesson an `onReplay` that starts it over from the first step. */
export function withReplay<P extends { onReplay: () => void }>(Lesson: ComponentType<P>) {
  return function ReplayableLesson(props: Omit<P, "onReplay">) {
    const [run, setRun] = useState(0);
    const onReplay = () => {
      window.scrollTo(0, 0);
      setRun(run + 1);
    };
    return <Lesson key={run} {...({ ...props, onReplay } as P)} />;
  };
}
