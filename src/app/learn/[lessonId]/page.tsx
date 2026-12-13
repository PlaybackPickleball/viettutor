import { notFound } from "next/navigation";
import { JourneyLessonClient } from "@/components/journey/JourneyLessonClient";
import { SaigonCafeXinChaoClient } from "@/components/journey/SaigonCafeXinChaoClient";
import { getJourneyPlayableLesson } from "@/lib/journey";
import { SAIGON_CAFE_LESSON_ID } from "@/lib/journey/saigonCafeXinChao";

type Props = { params: Promise<{ lessonId: string }> };

export default async function JourneyLessonPage({ params }: Props) {
  const { lessonId } = await params;
  // Pilot: Saigon café mission for u1-l01 only — same URL / lesson id / progress.
  if (lessonId === SAIGON_CAFE_LESSON_ID) {
    return <SaigonCafeXinChaoClient />;
  }
  const lesson = getJourneyPlayableLesson(lessonId);
  if (!lesson) notFound();
  return <JourneyLessonClient lesson={lesson} />;
}
