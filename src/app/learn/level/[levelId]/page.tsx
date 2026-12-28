import { LevelOverviewClient } from "@/components/learn/LevelOverviewClient";

type Props = { params: Promise<{ levelId: string }> };

export default async function LevelOverviewPage({ params }: Props) {
  const { levelId } = await params;
  return <LevelOverviewClient levelId={decodeURIComponent(levelId)} />;
}
