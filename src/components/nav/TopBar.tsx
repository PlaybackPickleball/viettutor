import type { ReactNode } from "react";
import { BackLink } from "@/components/nav/BackLink";

type Props = {
  backHref: string;
  backLabel: string;
  title: string;
  titleVi?: string;
  /** One small control on the right. */
  action?: ReactNode;
};

/** Back and the screen name, the same on every screen below the tabs. */
export function TopBar({ backHref, backLabel, title, titleVi, action }: Props) {
  return (
    <div className="top-bar gap-2">
      <BackLink href={backHref} label={backLabel} />
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[1.0625rem] leading-snug text-ink">{title}</h1>
        {titleVi ? (
          <p className="text-xs text-ink/75" lang="vi">
            {titleVi}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
