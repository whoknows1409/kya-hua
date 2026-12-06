import { Setup } from "@/components/setup/Setup";
import { matchSummaries } from "@/lib/match/registry";

export default function Home() {
  return <Setup matches={matchSummaries()} />;
}
