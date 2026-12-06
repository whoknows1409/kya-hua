// Generates every moment card and briefing with Gemini, checks them, and
// saves only the ones that pass.
//
// Usage:
//   npx tsx --env-file=.env.local scripts/generate-cards.ts [--match 1415755] [--lang hi] [--level new]
//        [--limit 5] [--force] [--concurrency 4] [--no-judge]
//
// Each (match, language, level) is one chain, written in match order so a
// card can see the headlines before it and the story flows. Chains run in
// parallel. Results are written after every card, so the script can be
// stopped and re-run: it only fills what is missing (or everything with --force).
//
// For each card: generate -> deterministic checks (numbers, spoilers,
// language, gender, length) -> LLM judge (grounded, no spoiler, right
// language, gender-neutral).
// A failure is fed back to the model as a correction, up to 3 attempts.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { checkBriefing, checkCard, labelledBriefing, labelledCard } from "../src/lib/ai/checks";
import { momentFacts, preMatchFacts } from "../src/lib/ai/facts";
import { generateJson, isDailyQuota, MODELS, ThinkingLevel } from "../src/lib/ai/gemini";
import { JUDGE_PROMPT, briefingSystemPrompt, cardSystemPrompt, LANGUAGE_GUIDE } from "../src/lib/ai/prompts";
import { STRUCTURAL } from "../src/lib/cricket/moments";
import {
  BriefingSchema,
  LANGS,
  LEVELS,
  MomentCardSchema,
  type Briefing,
  type CardSet,
  type Lang,
  type Level,
  type MomentCard,
} from "../src/lib/content/schema";
import type { MatchBundle } from "../src/lib/match/bundle";

const root = path.resolve(import.meta.dirname, "..");
const MATCH_IDS = ["1415755", "1415719"];
const MAX_ATTEMPTS = 3;

const { values: args } = parseArgs({
  options: {
    match: { type: "string" },
    lang: { type: "string" },
    level: { type: "string" },
    limit: { type: "string" },
    force: { type: "boolean", default: false },
    concurrency: { type: "string", default: "4" },
    "no-judge": { type: "boolean", default: false },
  },
});

const JudgeSchema = z.object({
  grounded: z.boolean(),
  spoiler: z.boolean(),
  language: z.boolean(),
  genderNeutral: z.boolean(),
  issues: z.array(z.string()),
});

interface Log {
  variant: string;
  item: string;
  attempts: number;
  passed: boolean;
  issues: string[];
}

const log: Log[] = [];

/** Set when a daily quota runs out: every chain stops at its next step, keeping what it saved. */
let stopped: string | null = null;
class QuotaStop extends Error {}

function stopIfQuota(err: unknown): void {
  if (!isDailyQuota(err)) return;
  stopped ??= (err as Error).message.match(/model: ([\w.-]+)/)?.[1] ?? "a model";
  throw new QuotaStop();
}

function loadBundle(id: string): MatchBundle {
  return JSON.parse(readFileSync(path.join(root, "src/data/matches", `${id}.json`), "utf8"));
}

function cardsPath(id: string, lang: Lang, level: Level) {
  return path.join(root, "public/cards", id, `${lang}.${level}.json`);
}

function save(file: string, data: unknown) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 1));
  renameSync(`${file}.tmp`, file);
}

async function judge(facts: unknown, text: string, lang: Lang): Promise<string[]> {
  if (args["no-judge"]) return [];
  const verdict = await generateJson({
    model: MODELS.judge,
    system: JUDGE_PROMPT,
    user: `Requested language: ${LANGUAGE_GUIDE[lang]}\n\nFACTS:\n${JSON.stringify(facts, null, 1)}\n\nTEXT TO CHECK:\n${text}`,
    schema: JudgeSchema,
    temperature: 0,
    thinking: ThinkingLevel.LOW,
  });
  const problems: string[] = [];
  if (!verdict.grounded) problems.push("not grounded in the facts");
  if (verdict.spoiler) problems.push("reveals what happens later");
  if (!verdict.language) problems.push("wrong language or script");
  if (!verdict.genderNeutral) problems.push("assumes the reader's gender");
  return problems.length ? [...problems, ...verdict.issues] : [];
}

/** Generate -> check -> judge, feeding problems back, up to MAX_ATTEMPTS. */
async function produce<T>(
  variant: string,
  item: string,
  make: (feedback: string) => Promise<T>,
  check: (out: T) => string[],
  textOf: (out: T) => string,
  facts: unknown,
  lang: Lang,
): Promise<T | null> {
  let feedback = "";
  let issues: string[] = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (stopped) throw new QuotaStop();
    let out: T;
    try {
      out = await make(feedback);
    } catch (err) {
      stopIfQuota(err);
      issues = [`generation failed: ${(err as Error).message.slice(0, 200)}`];
      continue;
    }
    issues = check(out);
    if (!issues.length) {
      try {
        issues = await judge(facts, textOf(out), lang);
      } catch (err) {
        stopIfQuota(err);
        issues = [`judge failed: ${(err as Error).message.slice(0, 200)}`];
        continue; // an unjudged card is never saved
      }
    }
    if (!issues.length) {
      log.push({ variant, item, attempts: attempt, passed: true, issues: [] });
      return out;
    }
    feedback = `\n\nYour previous answer had these problems. Fix them:\n- ${issues.join("\n- ")}`;
  }
  log.push({ variant, item, attempts: MAX_ATTEMPTS, passed: false, issues });
  console.warn(`  ✗ ${variant} ${item}: ${issues.join("; ")}`);
  return null;
}

async function runChain(m: MatchBundle, lang: Lang, level: Level) {
  try {
    await writeChain(m, lang, level);
  } catch (err) {
    if (!(err instanceof QuotaStop)) throw err;
  }
}

async function writeChain(m: MatchBundle, lang: Lang, level: Level) {
  const id = m.timeline.matchId;
  const variant = `${id}/${lang}.${level}`;
  const file = cardsPath(id, lang, level);
  const existing: CardSet | null = !args.force && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const set: CardSet = existing ?? {
    matchId: id,
    lang,
    level,
    model: MODELS.gen,
    generatedAt: new Date().toISOString(),
    briefing: null as unknown as Briefing,
    cards: {},
  };
  const [A, B] = m.timeline.teams;
  const teamsLine = `Team batting first (side A): ${A}. Chasing team (side B): ${B}.`;

  if (!set.briefing) {
    const facts = preMatchFacts(m);
    const squadIds = new Set(Object.values(m.squads).flat().map((p) => p.id));
    const briefing = await produce<Briefing>(
      variant,
      "briefing",
      (feedback) =>
        generateJson({
          model: MODELS.gen,
          system: briefingSystemPrompt(lang, level),
          user: `${teamsLine}\n\nFACTS:\n${JSON.stringify(facts, null, 1)}${feedback}`,
          schema: BriefingSchema,
          thinking: ThinkingLevel.LOW,
        }),
      (b) => checkBriefing(b, facts, lang, squadIds).issues,
      (b) => labelledBriefing(b, m.timeline.teams),
      facts,
      lang,
    );
    if (briefing) {
      set.briefing = briefing;
      save(file, set);
    }
  }

  const pre = preMatchFacts(m);
  const background = { match: pre.match, background: pre.background, conditions: pre.conditions };
  const limit = args.limit ? Number(args.limit) : Infinity;
  let made = 0;
  const headlines: string[] = [];
  for (const mo of m.moments) {
    const done = set.cards[mo.id];
    if (done) {
      headlines.push(done.headline);
      continue;
    }
    if (made >= limit) break;
    const facts = { ...background, ...momentFacts(m, mo) };
    const story = headlines.slice(-4);
    const card = await produce<MomentCard>(
      variant,
      mo.id,
      (feedback) =>
        generateJson({
          model: MODELS.gen,
          system: cardSystemPrompt(lang, level),
          user: `${teamsLine}\n${story.length ? `Headlines of the last cards in the feed (don't repeat their wording): ${story.join(" | ")}\n` : ""}${STRUCTURAL.has(mo.kind) ? "This card marks a stage of the match, not a single ball: keep it short and set up what comes next.\n" : ""}\nFACTS:\n${JSON.stringify(facts, null, 1)}${feedback}`,
          schema: MomentCardSchema,
          thinking: ThinkingLevel.LOW,
        }),
      (c) => checkCard(c, facts, lang, mo.kind === "result").issues,
      (c) => labelledCard(c, m.timeline.teams),
      facts,
      lang,
    );
    made += 1;
    if (card) {
      set.cards[mo.id] = card;
      headlines.push(card.headline);
      set.generatedAt = new Date().toISOString();
      save(file, set);
    }
  }
  const total = m.moments.length;
  console.log(`✓ ${variant}: ${Object.keys(set.cards).length}/${total} cards, briefing ${set.briefing ? "ok" : "missing"}`);
}

/** Counts every saved card across all matches, languages and levels. */
function librarySummary() {
  let cards = 0;
  let briefings = 0;
  let expected = 0;
  for (const id of MATCH_IDS) {
    const m = loadBundle(id);
    for (const lang of LANGS)
      for (const level of LEVELS) {
        expected += m.moments.length;
        const file = cardsPath(id, lang, level);
        if (!existsSync(file)) continue;
        const set: CardSet = JSON.parse(readFileSync(file, "utf8"));
        cards += Object.keys(set.cards).length;
        if (set.briefing) briefings += 1;
      }
  }
  return { cards, expectedCards: expected, briefings, variants: MATCH_IDS.length * LANGS.length * LEVELS.length, models: { gen: MODELS.gen, judge: MODELS.judge } };
}

async function pool<T>(items: T[], size: number, fn: (x: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      while (queue.length) await fn(queue.shift()!);
    }),
  );
}

async function main() {
  if (!process.env.GEMINI_API_KEY) throw new Error("Set GEMINI_API_KEY in .env.local and run with --env-file=.env.local");
  const matches = (args.match ? [args.match] : MATCH_IDS).map(loadBundle);
  const langs = (args.lang ? [args.lang] : LANGS) as Lang[];
  const levels = (args.level ? [args.level] : LEVELS) as Level[];
  const chains = matches.flatMap((m) => langs.flatMap((lang) => levels.map((level) => ({ m, lang, level }))));
  console.log(`models: gen=${MODELS.gen} judge=${MODELS.judge} | ${chains.length} chains`);
  const started = Date.now();
  await pool(chains, Number(args.concurrency), (c) => runChain(c.m, c.lang, c.level));

  const passed = log.filter((l) => l.passed);
  const firstTry = passed.filter((l) => l.attempts === 1).length;
  const report = {
    finishedAt: new Date().toISOString(),
    minutes: Math.round((Date.now() - started) / 6000) / 10,
    models: { gen: MODELS.gen, judge: MODELS.judge },
    items: log.length,
    passed: passed.length,
    passedFirstTry: firstTry,
    fixedAfterFeedback: passed.length - firstTry,
    failed: log.filter((l) => !l.passed),
  };
  save(path.join(root, "docs/ai-reports", `generation-${new Date().toISOString().replace(/[:.]/g, "-")}.json`), report);
  // a summary of the whole card library (not just this run) for the "How it works" page
  save(path.join(root, "src/data/generation-report.json"), { status: "done", ...librarySummary(), lastRun: { ...report, failed: report.failed.length } });
  console.log(`\n${report.passed}/${report.items} passed (${firstTry} first try, ${report.fixedAfterFeedback} fixed after feedback, ${report.failed.length} failed) in ${report.minutes} min`);
  if (stopped) {
    console.log(`\nStopped early: the daily quota for ${stopped} is used up. Everything that passed is saved; run the same command again once the quota resets (or after enabling billing) to continue.`);
    process.exitCode = 2;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
