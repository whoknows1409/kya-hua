import { Setup } from "@/components/setup/Setup";
import { listedSummaries } from "@/lib/match/registry";

export default function Home() {
  return <Setup matches={listedSummaries()} />;
}
