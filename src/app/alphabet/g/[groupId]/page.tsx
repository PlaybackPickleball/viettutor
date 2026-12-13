import { notFound } from "next/navigation";
import { AlphabetGroupLessonClient } from "@/components/alphabet/AlphabetGroupLessonClient";
import { getAlphabetGroup } from "@/lib/alphabetFoundations/groups";

type Props = { params: Promise<{ groupId: string }> };

export default async function AlphabetGroupPage({ params }: Props) {
  const { groupId } = await params;
  const group = getAlphabetGroup(groupId);
  if (!group) notFound();
  return <AlphabetGroupLessonClient group={group} />;
}
