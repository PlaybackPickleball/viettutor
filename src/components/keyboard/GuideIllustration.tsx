import type { GuideStep } from "@/lib/keyboard/guideSteps";

type Props = {
  device: "iphone" | "android";
  step: GuideStep | null;
  practiceFrame: number;
};

/** Illustrated menu, distinct from a real phone settings screen. */
export function GuideIllustration({ device, step, practiceFrame }: Props) {
  const practice = ["a", "ă", "ăn"][Math.min(2, practiceFrame)] ?? "a";
  return (
    <figure className="mx-auto w-full max-w-[18rem]">
      <div className="rounded-[2rem] bg-ink px-3 pb-4 pt-3 text-paper">
        <div className="mx-auto mb-3 h-2 w-16 rounded-full bg-paper/30" />
        <div className="rounded-[1.4rem] bg-[#f7f4ee] px-3 py-4 text-ink">
          {step ? (
            <>
              <p className="text-center text-sm font-semibold">{step.screen}</p>
              {step.gear ? null : (
                <p className="mt-1 text-center text-xs text-ink/75">
                  {step.hold
                    ? step.hold === "globe"
                      ? "Hold the globe key first"
                      : "Hold the space bar first"
                    : "Select the highlighted row"}
                </p>
              )}
              <ul className="mt-3 space-y-2">
                {step.rows.map((row, index) => {
                  const active = index === step.highlight;
                  return (
                    <li
                      key={row}
                      className={`flex min-h-12 items-center justify-between rounded-xl px-3 text-sm ${
                        active ? "bg-coral font-semibold text-paper" : "bg-paper text-ink/75"
                      }`}
                    >
                      <span>{row}</span>
                      <span aria-hidden>{active ? "●" : "›"}</span>
                    </li>
                  );
                })}
              </ul>
              {step.gear || step.hold ? (
                <div className="mt-3 rounded-xl bg-[#e7efe9] px-2 py-2">
                  <div className="flex justify-center gap-1">
                    {"QWERTYUIO".split("").map((key) => (
                      <span
                        key={key}
                        className="flex h-7 w-6 items-center justify-center rounded bg-paper text-xs"
                      >
                        {key}
                      </span>
                    ))}
                  </div>
                  <div className="mt-1 flex gap-1">
                    <span
                      className={`flex h-8 flex-1 items-center justify-center rounded text-xs ${step.hold === "globe" ? "bg-coral-soft font-semibold text-coral-ink" : "bg-paper"}`}
                    >
                      {device === "iphone" ? "Globe" : "?123"}
                    </span>
                    <span
                      className={`flex h-8 flex-[2] items-center justify-center rounded text-xs ${step.hold === "space" ? "bg-coral-soft font-semibold text-coral-ink" : "bg-paper"}`}
                    >
                      space
                    </span>
                    <span className="flex h-8 flex-1 items-center justify-center rounded bg-paper text-xs">
                      enter
                    </span>
                  </div>
                </div>
              ) : null}
              <p className="mt-3 text-center text-xs text-ink/75">
                {step.gear
                  ? "Look for the gear in the toolbar."
                  : step.screen === "Vietnamese"
                    ? "Confirm with Done if prompted."
                    : "Menu labels may vary."}
              </p>
            </>
          ) : (
            <div className="py-4 text-center">
              <p className="text-xs font-semibold tracking-wide text-coral-ink">TO EAT</p>
              <p className="mt-3 font-hand text-6xl" lang="vi">
                {practice}
              </p>
              <div className="mt-4 flex justify-center gap-2">
                {["a", "w", "n"].map((key, index) => (
                  <span
                    key={key}
                    className={`flex h-12 w-12 items-center justify-center rounded-xl text-lg font-semibold ${
                      index === practiceFrame ? "bg-coral-soft font-semibold text-coral-ink" : "bg-paper"
                    }`}
                  >
                    {key}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm text-ink/75">aw makes ă</p>
            </div>
          )}
        </div>
      </div>
      <figcaption className="mt-2 text-center text-xs text-ink/75">
        Illustrated guide · {device === "iphone" ? "Apple keyboard" : "Gboard required"}
      </figcaption>
    </figure>
  );
}
