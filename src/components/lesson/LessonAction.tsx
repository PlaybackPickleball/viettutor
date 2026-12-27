import type { ReactNode } from "react";

/** Holds the one primary action, above the tab bar on every lesson screen. */
export function LessonAction({ children }: { children: ReactNode }) {
  return (
    <div className="lesson-action" data-lesson-action="">
      {children}
    </div>
  );
}
