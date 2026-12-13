import { notFound } from "next/navigation";
import { FamilyInboxMissionClient } from "@/components/familyInbox/FamilyInboxMissionClient";
import { getInboxMission } from "@/lib/familyInbox/missions";

type Props = { params: Promise<{ missionId: string }> };

export default async function FamilyInboxMissionPage({ params }: Props) {
  const { missionId } = await params;
  const mission = getInboxMission(missionId);
  if (!mission) notFound();
  return <FamilyInboxMissionClient mission={mission} />;
}
