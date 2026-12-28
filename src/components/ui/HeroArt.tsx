export type Scene =
  "home" | "practice" | "translate" | "lesson" | "family" | "win" | "karaoke" | "player" | "passport";

const HEIGHT = { short: "h-[5.75rem]", regular: "h-[8.5rem]", big: "h-[11.5rem]" };

/** Where the faces sit, so a shallow crop keeps them. */
const FOCUS: Record<Scene, string> = {
  home: "object-[50%_28%]",
  practice: "object-[50%_38%]",
  translate: "object-[50%_62%]",
  lesson: "object-[50%_38%]",
  family: "object-[50%_36%]",
  win: "object-[50%_36%]",
  karaoke: "object-[50%_42%]",
  player: "object-[50%_42%]",
  passport: "object-[50%_62%]",
};

/** A companion illustration. Hidden with Simplified artwork, and on short screens when small. */
export function HeroArt({
  scene,
  size = "regular",
  className = "",
}: {
  scene: Scene;
  size?: keyof typeof HEIGHT;
  className?: string;
}) {
  return (
    <div
      className={`hero-art w-full shrink-0 overflow-hidden rounded-2xl bg-leaf-soft ${HEIGHT[size]} ${className}`}
      data-size={size}
      data-scene={scene}
      aria-hidden
    >
      {/* A hidden lazy image is never downloaded, which Simplified artwork relies on. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/art/${scene}.webp`}
        alt=""
        width={506}
        height={335}
        loading="lazy"
        className={`h-full w-full object-cover ${FOCUS[scene]}`}
      />
    </div>
  );
}
