import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Companion } from "@/components/companion/Companion";
import { getBundle, MATCH_IDS, matchSummaries } from "@/lib/match/registry";

export function generateStaticParams() {
  return MATCH_IDS.map((matchId) => ({ matchId }));
}

export default async function WatchPage({ params }: PageProps<"/watch/[matchId]">) {
  const { matchId } = await params;
  const bundle = getBundle(matchId);
  const summary = matchSummaries().find((m) => m.id === matchId);
  if (!bundle || !summary) notFound();
  return (
    <Suspense fallback={<p className="p-6 font-display text-4xl text-marigold">Kya Hua?</p>}>
      <Companion bundle={bundle} summary={summary} />
    </Suspense>
  );
}
