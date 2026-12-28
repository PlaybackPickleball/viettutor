import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/ui/Icon";

/** Shared top bar for the five tab screens. Leave out the title when the screen shows its own heading. */
export function AppHeader({ title, intro }: { title?: string; intro?: string }) {
  return (
    <header className="mb-4">
      <div className="top-bar justify-between gap-3">
        <BrandMark />
        <Link
          href="/profile"
          aria-label="Passport and settings"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-paper text-ink hover:bg-soft"
        >
          <Icon name="passport" />
        </Link>
      </div>
      {title ? <h1 className="mt-5 font-display text-2xl text-ink">{title}</h1> : null}
      {intro ? <p className="mt-1 text-sm text-ink/75">{intro}</p> : null}
    </header>
  );
}
