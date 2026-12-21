type Props = {
  step: number;
  title: string;
  rows: string[];
  highlight: string;
  platform: "iphone" | "android";
};

/** Labeled instructional drawing — not a device screenshot. */
export function PhoneIllustration({ step, title, rows, highlight, platform }: Props) {
  return (
    <figure className="mx-auto w-full max-w-[16rem]">
      <svg viewBox="0 0 220 360" role="img" aria-label={`Illustration: ${title}`} className="h-auto w-full">
        <rect x="18" y="8" width="184" height="344" rx="28" fill="#fffaf3" stroke="#3d2e24" strokeWidth="3" />
        <rect
          x="78"
          y="18"
          width="64"
          height="10"
          rx="5"
          fill={platform === "iphone" ? "#3d2e24" : "#e8d9c8"}
        />
        <text x="110" y="58" textAnchor="middle" fill="#3d2e24" fontSize="13" fontWeight="600">
          {title}
        </text>
        {rows.map((row, index) => {
          const y = 78 + index * 36;
          const active = row === highlight;
          return (
            <g key={row}>
              <rect
                x="36"
                y={y}
                width="148"
                height="30"
                rx="10"
                fill={active ? "#fff4ec" : "#f7efe4"}
                stroke={active ? "#e07a4a" : "#e8d9c8"}
                strokeWidth={active ? 2.5 : 1}
              />
              <text x="48" y={y + 20} fill="#3d2e24" fontSize="11">
                {row}
              </text>
              {active ? (
                <g>
                  <circle cx="188" cy={y - 2} r="11" fill="#e07a4a" />
                  <text x="188" y={y + 2} textAnchor="middle" fill="#fffaf3" fontSize="11" fontWeight="700">
                    {step}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-center text-xs text-ink/45">
        Instructional illustration, not a phone screenshot.
      </figcaption>
    </figure>
  );
}
