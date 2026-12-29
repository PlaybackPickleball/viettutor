import { Icon } from "@/components/ui/Icon";
import { tutorById, type TutorId } from "@/lib/liveTutor/catalog";
import type { TutorMood } from "@/lib/liveTutor/conversation";

export function TutorImage({ tutor, className = "" }: { tutor: TutorId; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={tutorById(tutor)!.portrait}
      alt=""
      width={360}
      height={360}
      className={`art-only shrink-0 object-cover ${className}`}
    />
  );
}

const LABEL: Record<TutorMood, string> = {
  idle: "Your turn",
  listening: "Listening to you",
  thinking: "Thinking",
  speaking: "Speaking",
};

export function LivePortrait({ tutor, mood }: { tutor: TutorId; mood: TutorMood }) {
  return (
    <div className="flex flex-col items-center" data-mood={mood}>
      <div className="tutor-portrait" data-mood={mood} aria-hidden>
        <TutorImage tutor={tutor} className="h-full w-full rounded-full" />
        <span className="plain-only">
          <Icon name={mood === "listening" ? "mic" : "sound"} size={36} className="text-leaf" />
        </span>
      </div>
      <p className="mt-2 flex h-6 items-center gap-2 text-sm font-semibold text-ink" aria-live="polite">
        {mood === "speaking" || mood === "thinking" ? (
          <span className="tutor-bars" data-mood={mood} aria-hidden>
            <i />
            <i />
            <i />
          </span>
        ) : null}
        {LABEL[mood]}
      </p>
    </div>
  );
}
