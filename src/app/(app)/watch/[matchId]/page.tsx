import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Companion } from "@/components/companion/Companion";
import { getBundle, listedSummaries, MATCH_IDS, matchSummaries } from "@/lib/match/registry";

export function generateStaticParams() {
  return MATCH_IDS.map((matchId) => ({ matchId }));
}

// Not async: the match id is read inside the Suspense boundary, so the page
// shell renders straight away (Cache Components pattern).
export default function WatchPage({ params }: PageProps<"/watch/[matchId]">) {
  return (
    <Suspense fallback={<p className="p-6 font-display text-4xl text-marigold">Kya Hua?</p>}>
      <Watch params={params} />
    </Suspense>
  );
}

async function Watch({ params }: { params: PageProps<"/watch/[matchId]">["params"] }) {
  const { matchId } = await params;
  const bundle = getBundle(matchId);
  const summary = matchSummaries().find((m) => m.id === matchId);
  if (!bundle || !summary) notFound();
  const otherMatchId = listedSummaries().find((m) => m.id !== matchId)?.id ?? null;
  return <Companion bundle={bundle} summary={summary} otherMatchId={otherMatchId} />;
}
