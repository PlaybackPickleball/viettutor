import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** One bordered group of rows. */
export function RowList({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <ul
      className={`divide-y divide-[#eee8df] overflow-hidden rounded-2xl border border-rule bg-paper ${className}`}
    >
      {children}
    </ul>
  );
}

type RowProps = {
  icon?: IconName;
  title: string;
  titleVi?: string;
  detail?: string;
};

function RowBody({ icon, title, titleVi, detail }: RowProps) {
  return (
    <>
      {icon ? <Icon name={icon} className="text-leaf" /> : null}
      <span className="min-w-0 flex-1">
        <span className="font-semibold text-ink">{title}</span>
        {titleVi ? (
          <span className="ml-2 text-sm text-ink/75" lang="vi">
            {titleVi}
          </span>
        ) : null}
        {detail ? <span className="block text-sm text-ink/75">{detail}</span> : null}
      </span>
    </>
  );
}

const ROW = "flex min-h-[3.625rem] w-full items-center gap-3 px-3.5 py-2.5 text-left";

export function LinkRow({ href, ...body }: RowProps & { href: string }) {
  return (
    <li>
      <Link
        href={href}
        className={`${ROW} hover:bg-soft/60`}
        data-keyboard-guide-entry={href.startsWith("/keyboard?") ? "" : undefined}
      >
        <RowBody {...body} />
        <Icon name="right" size={18} className="text-ink/60" />
      </Link>
    </li>
  );
}

export function ButtonRow({ onClick, ...body }: RowProps & { onClick: () => void }) {
  return (
    <li>
      <button type="button" className={`${ROW} hover:bg-soft/60`} onClick={onClick}>
        <RowBody {...body} />
        <Icon name="right" size={18} className="text-ink/60" />
      </button>
    </li>
  );
}

/** A row with nothing to open, such as a locked message. */
export function TextRow(body: RowProps) {
  return (
    <li className={ROW}>
      <RowBody {...body} />
    </li>
  );
}

export function SwitchRow({
  checked,
  onChange,
  ...body
}: RowProps & { checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={ROW}
        onClick={() => onChange(!checked)}
      >
        <RowBody {...body} />
        <span
          className={`flex h-6 w-10 shrink-0 rounded-full p-[3px] transition ${checked ? "justify-end bg-leaf" : "bg-[#8f877c]"}`}
          aria-hidden
        >
          <span className="h-[18px] w-[18px] rounded-full bg-white" />
        </span>
      </button>
    </li>
  );
}
