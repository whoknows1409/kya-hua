// Counts the card library on disk, for the "How it works" page.
//
// Usage: npx tsx scripts/library.ts   (writes src/data/generation-report.json)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { LANGS, LEVELS, type CardSet } from "../src/lib/content/schema";
import type { MatchBundle } from "../src/lib/match/bundle";

const root = path.resolve(import.meta.dirname, "..");
export const MATCH_IDS = ["1415755", "1415719"];

export function librarySummary() {
  let cards = 0;
  let briefings = 0;
  let expected = 0;
  const perMatch: Record<string, { cards: number; expected: number }> = {};
  for (const id of MATCH_IDS) {
    const m: MatchBundle = JSON.parse(readFileSync(path.join(root, "src/data/matches", `${id}.json`), "utf8"));
    perMatch[id] = { cards: 0, expected: 0 };
    for (const lang of LANGS)
      for (const level of LEVELS) {
        expected += m.moments.length;
        perMatch[id].expected += m.moments.length;
        const file = path.join(root, "public/cards", id, `${lang}.${level}.json`);
        if (!existsSync(file)) continue;
        const set: CardSet = JSON.parse(readFileSync(file, "utf8"));
        const n = Object.keys(set.cards).length;
        cards += n;
        perMatch[id].cards += n;
        if (set.briefing) briefings += 1;
      }
  }
  return { cards, expectedCards: expected, briefings, variants: MATCH_IDS.length * LANGS.length * LEVELS.length, perMatch };
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  const summary = { status: "done", ...librarySummary() };
  writeFileSync(path.join(root, "src/data/generation-report.json"), JSON.stringify(summary, null, 1) + "\n");
  console.log(summary);
}
