import { Setup } from "@/components/setup/Setup";
import { comingSoonSummaries, listedSummaries } from "@/lib/match/registry";

export default function Home() {
  return <Setup matches={listedSummaries()} upcoming={comingSoonSummaries()} />;
}
