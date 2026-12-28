/** A thin bar. The words beside it give the numbers. */
export function ProgressBar({
  value,
  total,
  className = "",
}: {
  value: number;
  total: number;
  className?: string;
}) {
  return (
    <div className={`h-[7px] overflow-hidden rounded-full bg-[#e8e0d4] ${className}`} aria-hidden>
      <div
        className="h-full rounded-full bg-coral transition-all"
        style={{ width: `${Math.round((value / Math.max(1, total)) * 100)}%` }}
      />
    </div>
  );
}
