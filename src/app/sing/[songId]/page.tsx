import { getPlaybackKaraokeSong } from "@/lib/karaoke/catalog.server";
import { SingPlayerClient } from "./SingPlayerClient";

export default async function SingSongPage({
  params,
}: {
  params: Promise<{ songId: string }>;
}) {
  const { songId } = await params;
  const initialKaraoke = await getPlaybackKaraokeSong(songId);
  return <SingPlayerClient songId={songId} initialKaraoke={initialKaraoke} />;
}
