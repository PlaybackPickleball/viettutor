import { HeroArt } from "@/components/ui/HeroArt";
import { ProgressBar } from "@/components/ui/ProgressBar";

/** The end of a review. A review keeps no score, so this only counts what was seen. */
export function ReviewResult({
  done,
  total,
  unit,
}: {
  done: number;
  total: number;
  unit: "items" | "words";
}) {
  return (
    <div className="space-y-4">
      <HeroArt scene="win" size="big" />
      <section className="ami-card px-4 py-4" aria-label="This review">
        <p className="mb-2 flex items-center justify-between gap-3">
          <span className="font-semibold text-ink">{unit === "items" ? "Items" : "Words"} reviewed</span>
          <span className="pill-green">
            {done} of {total}
          </span>
        </p>
        <ProgressBar value={done} total={total} />
        <p className="mt-2 text-sm text-ink/75">Anything you missed comes back sooner.</p>
      </section>
    </div>
  );
}
