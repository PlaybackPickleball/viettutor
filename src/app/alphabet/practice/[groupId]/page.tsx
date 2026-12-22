import { notFound } from "next/navigation";
import { NameSoundPracticeClient } from "@/components/alphabet/NameSoundPracticeClient";
import { getAlphabetGroup } from "@/lib/alphabetFoundations/groups";

type Props = { params: Promise<{ groupId: string }> };

export default async function AlphabetNameSoundPracticePage({ params }: Props) {
  const { groupId } = await params;
  if (!getAlphabetGroup(groupId)) notFound();
  return <NameSoundPracticeClient groupId={groupId} />;
}
