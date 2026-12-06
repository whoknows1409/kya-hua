// Independent audit of the finished card library.
//
// The writer and the judge are both gemini-3.5-flash, so "the judge passed
// it" is not proof on its own. This script draws a random sample of saved
// cards and has a different, stronger model re-check each one against the
// same facts. The result is an honest error rate for the "How it works" page.
//
// Usage: npx tsx --env-file=.env.local scripts/audit-cards.ts [--sample 40] [--model gemini-3.8-flash] [--seed 7]
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { labelledCard } from "../src/lib/ai/checks";
import { momentFacts, preMatchFacts } from "../src/lib/ai/facts";
import { generateJson, ThinkingLevel } from "../src/lib/ai/gemini";
import { JUDGE_PROMPT, LANGUAGE_GUIDE } from "../src/lib/ai/prompts";
import type { CardSet } from "../src/lib/content/schema";
import type { MatchBundle } from "../src/lib/match/bundle";

const root = path.resolve(import.meta.dirname, "..");
const { values: args } = parseArgs({
  options: {
    sample: { type: "string", default: "40" },
    model: { type: "string", default: "gemini-3.8-flash" },
    seed: { type: "string", default: "7" },
    concurrency: { type: "string", default: "4" },
  },
});

const Verdict = z.object({
  problems: z.array(z.object({ type: z.enum(["false_fact", "spoiler", "language", "gender"]), quote: z.string(), why: z.string() })),
});

/** Small seeded PRNG so the same sample can be drawn again. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

async function main() {
  const bundles = new Map<string, MatchBundle>();
  const pool: { set: CardSet; momentId: string }[] = [];
  for (const id of readdirSync(path.join(root, "public/cards"))) {
    bundles.set(id, JSON.parse(readFileSync(path.join(root, "src/data/matches", `${id}.json`), "utf8")));
    for (const file of readdirSync(path.join(root, "public/cards", id))) {
      const set: CardSet = JSON.parse(readFileSync(path.join(root, "public/cards", id, file), "utf8"));
      for (const momentId of Object.keys(set.cards)) pool.push({ set, momentId });
    }
  }
  const random = rng(Number(args.seed));
  const sample = [...pool].sort(() => random() - 0.5).slice(0, Number(args.sample));
  console.log(`auditing ${sample.length} of ${pool.length} cards with ${args.model}`);

  const results: { card: string; problems: z.infer<typeof Verdict>["problems"] }[] = [];
  const queue = [...sample];
  await Promise.all(
    Array.from({ length: Number(args.concurrency) }, async () => {
      while (queue.length) {
        const { set, momentId } = queue.shift()!;
        const m = bundles.get(set.matchId)!;
        const mo = m.moments.find((x) => x.id === momentId)!;
        const pre = preMatchFacts(m);
        const facts = { match: pre.match, background: pre.background, conditions: pre.conditions, ...momentFacts(m, mo) };
        const text = labelledCard(set.cards[momentId], m.timeline.teams);
        const name = `${set.matchId}/${set.lang}.${set.level}/${momentId}`;
        try {
          const v = await generateJson({
            model: args.model!,
            system: JUDGE_PROMPT,
            user: `Requested language: ${LANGUAGE_GUIDE[set.lang]}\n\nFACTS:\n${JSON.stringify(facts, null, 1)}\n\nTEXT TO CHECK:\n${text}`,
            schema: Verdict,
            temperature: 0,
            thinking: ThinkingLevel.HIGH,
          });
          const problems = v.problems.filter((p) => p.quote.trim() && text.includes(p.quote.trim().slice(0, 12)));
          results.push({ card: name, problems });
          console.log(`${problems.length ? "✗" : "✓"} ${name}${problems.map((p) => `\n    ${p.type}: "${p.quote}" (${p.why})`).join("")}`);
        } catch (err) {
          console.log(`? ${name}: audit call failed: ${(err as Error).message.slice(0, 120)}`);
        }
      }
    }),
  );

  const flagged = results.filter((r) => r.problems.length);
  const summary = {
    auditedAt: new Date().toISOString(),
    model: args.model,
    library: pool.length,
    audited: results.length,
    clean: results.length - flagged.length,
    byType: Object.fromEntries(["false_fact", "spoiler", "language", "gender"].map((t) => [t, flagged.filter((r) => r.problems.some((p) => p.type === t)).length])),
  };
  mkdirSync(path.join(root, "docs/ai-reports"), { recursive: true });
  writeFileSync(path.join(root, "docs/ai-reports", `audit-${summary.auditedAt.replace(/[:.]/g, "-")}.json`), JSON.stringify({ ...summary, results }, null, 1));
  writeFileSync(path.join(root, "src/data/audit-report.json"), JSON.stringify(summary, null, 1));
  console.log(`\n${summary.clean}/${summary.audited} cards had no problems. Flagged by type: ${JSON.stringify(summary.byType)}`);
}

main();
