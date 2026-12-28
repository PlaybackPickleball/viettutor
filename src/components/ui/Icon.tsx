/** The one outline icon set. Decorative: the control beside it carries the name. */
const PATHS = {
  home: "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  learn: "M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-4H3zM21 4h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-4h5z",
  practice: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 11.5v1",
  translate: "M3 5h12M9 3v2M6 6c1 5 4 8 9 11M13 6c-1 5-4 8-9 11M14 21l4-10 4 10M15.5 17h5",
  music: "M9 18V6l12-3v12M9 10l12-3M6 16a3 2 0 1 0 0 4 3 2 0 0 0 0-4M18 13a3 2 0 1 0 0 4 3 2 0 0 0 0-4",
  passport:
    "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6M8 17h8",
  back: "M19 12H5m6 6-6-6 6-6",
  right: "m9 5 7 7-7 7",
  left: "m15 5-7 7 7 7",
  down: "m6 9 6 6 6-6",
  play: "M8 5l12 7-12 7z",
  check: "m5 12 4 4 10-10",
  lock: "M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7a4 4 0 0 1 8 0v4",
  sound: "M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12",
  mic: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8",
  write: "m4 17 12-12 3 3L7 20H4zM14 7l3 3",
  mail: "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 6l8 7 8-7",
  star: "m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
  scan: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M7 9h10m-10 3h10m-10 3h7",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l4 2",
  copy: "M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM16 8V4H4v12h4",
  swap: "M3 7h17l-4-4m5 14H4l4 4",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  repeat: "m17 3 4 4-4 4M21 7H7a4 4 0 0 0-4 4m4 10-4-4 4-4m-4 4h14a4 4 0 0 0 4-4",
  book: "M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v18",
  flag: "M5 22V3h13l-2 5 2 5H5",
  close: "m6 6 12 12M6 18 18 6",
  list: "M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1",
  image:
    "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 17l5-5 4 4 3-3 4 4M15.5 8.5h.5",
  paste: "M9 4H6v17h12V4h-3M9 3h6v4H9z",
  motion: "M3 8h9M3 12h6M3 16h9M16 6l5 6-5 6",
  help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.5",
  settings:
    "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
  text: "M4 6V4h16v2M12 4v16M9 20h6",
} as const;

export type IconName = keyof typeof PATHS;

const SOLID: ReadonlySet<IconName> = new Set(["play"]);

export function Icon({
  name,
  size = 21,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const solid = SOLID.has(name);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden
    >
      <path
        d={PATHS[name]}
        fill={solid ? "currentColor" : undefined}
        stroke={solid ? undefined : "currentColor"}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
