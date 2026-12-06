// Compares models for offline card writing on the same hard moments:
// time per card, whether it passes the deterministic checks, and the text.
//
// Usage: npx tsx --env-file=.env.local scripts/bench-cards.ts [model ...]
import { readFileSync } from "node:fs";
import path from "node:path";
import { checkCard } from "../src/lib/ai/checks";
import { momentFacts, preMatchFacts } from "../src/lib/ai/facts";
import { generateJson, ThinkingLevel } from "../src/lib/ai/gemini";
import { cardSystemPrompt } from "../src/lib/ai/prompts";
import { MomentCardSchema, type Lang } from "../src/lib/content/schema";
import type { MatchBundle } from "../src/lib/match/bundle";

const models = process.argv.slice(2).length ? process.argv.slice(2) : ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"];
const m: MatchBundle = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../src/data/matches/1415755.json"), "utf8"));
const pre = preMatchFacts(m);
const background = { match: pre.match, background: pre.background, conditions: pre.conditions };
// Klaasen's 24-run over, the Suryakumar catch, the innings break
const picks = [m.moments.find((x) => x.kind === "big_over" && x.importance > 40)!, m.moments.find((x) => x.kind === "wicket" && m.timeline.balls[x.at].label === "19.1")!, m.moments.find((x) => x.kind === "innings_break")!];

async function main() {
  for (const model of models) {
    for (const lang of ["hi", "mr"] as Lang[]) {
      for (const mo of picks) {
        const facts = { ...background, ...momentFacts(m, mo) };
        const started = Date.now();
        try {
          const card = await generateJson({
            model,
            system: cardSystemPrompt(lang, "new"),
            user: `Team batting first (side A): India. Chasing team (side B): South Africa.\n\nFACTS:\n${JSON.stringify(facts)}`,
            schema: MomentCardSchema,
            thinking: model.includes("lite") ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
            attempts: 2,
          });
          const check = checkCard(card, facts, lang, false);
          console.log(`\n${model} [${lang}] ${mo.id}  ${Date.now() - started} ms  checks: ${check.ok ? "pass" : check.issues.join("; ")}`);
          console.log(`  ${card.headline}\n  ${card.what}\n  ${card.why}\n  A feel: ${card.sides.A.feel}\n  A say: ${card.sides.A.say}\n  B say: ${card.sides.B.say}`);
        } catch (err) {
          console.log(`\n${model} [${lang}] ${mo.id}  ✗ ${(err as Error).message.slice(0, 160)}`);
        }
      }
    }
  }
}

main();
