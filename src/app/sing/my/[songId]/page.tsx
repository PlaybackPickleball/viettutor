import { MyKaraokePlayerClient } from "./MyKaraokePlayerClient";

export default async function MyKaraokeSongPage({
  params,
}: {
  params: Promise<{ songId: string }>;
}) {
  const { songId } = await params;
  return <MyKaraokePlayerClient songId={songId} />;
}
