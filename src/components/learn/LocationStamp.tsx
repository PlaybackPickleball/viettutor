import type { Chapter } from "@/lib/learn/adventureMap";

/** A postmark made from the chapter's illustration. Decorative, so the text beside it carries the meaning. */
export function LocationStamp({
  chapter,
  earned,
  className = "",
}: {
  chapter: Pick<Chapter, "id" | "placeVi">;
  earned: boolean;
  className?: string;
}) {
  const arc = `stamp-arc-${chapter.id}`;
  return (
    <span className={`relative block aspect-square ${className}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/journey/${chapter.id}.webp`}
        alt=""
        width={720}
        height={598}
        loading="lazy"
        className={`absolute inset-[18%] h-[64%] w-[64%] rounded-full object-cover ${earned ? "" : "opacity-30 grayscale"}`}
      />
      <svg
        viewBox="0 0 120 120"
        className={`absolute inset-0 h-full w-full ${earned ? "text-coral-ink" : "text-ink/40"}`}
      >
        <circle
          cx="60"
          cy="60"
          r="57"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="2.5 3.5"
        />
        <circle cx="60" cy="60" r="39" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path id={arc} d="M 16.5 60 A 43.5 43.5 0 0 1 103.5 60" fill="none" />
        <text fill="currentColor" fontSize="8" fontWeight="700" letterSpacing="1.2" textAnchor="middle">
          <textPath href={`#${arc}`} startOffset="50%">
            {chapter.placeVi.toLocaleUpperCase("vi")}
          </textPath>
        </text>
        <text
          x="60"
          y="109"
          fill="currentColor"
          fontSize="6.5"
          fontWeight="700"
          letterSpacing="0.8"
          textAnchor="middle"
        >
          ẤMi Viet
        </text>
      </svg>
    </span>
  );
}
