// Measures how fast each Gemini model answers a real "Kya hua?" catch-up,
// so the live model can be chosen on evidence (time to first words matters most).
//
// Usage: npx tsx --env-file=.env.local scripts/bench-live.ts [model ...]
import { readFileSync } from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { rangeFacts, preMatchFacts } from "../src/lib/ai/facts";
import { liveThinking } from "../src/lib/ai/gemini";
import { catchupPrompt } from "../src/lib/ai/prompts";
import type { MatchBundle } from "../src/lib/match/bundle";

const models = process.argv.slice(2).length ? process.argv.slice(2) : ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"];
const m: MatchBundle = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../src/data/matches/1415755.json"), "utf8"));
const pre = preMatchFacts(m);
const facts = { match: pre.match, background: pre.background, ...rangeFacts(m, 180, 219) };
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function run(model: string, lang: "en" | "hi" | "mr") {
  const started = Date.now();
  let first = 0;
  let text = "";
  try {
    const stream = await ai.models.generateContentStream({
      model,
      contents: `FACTS:\n${JSON.stringify(facts)}`,
      config: {
        systemInstruction: catchupPrompt(lang, "new", "A", m.timeline.teams),
        temperature: 0.7,
        maxOutputTokens: 400,
        thinkingConfig: { thinkingLevel: liveThinking(model) },
      },
    });
    for await (const chunk of stream) {
      if (chunk.text) {
        if (!first) first = Date.now() - started;
        text += chunk.text;
      }
    }
    console.log(`\n${model} [${lang}]  first words ${first} ms, done ${Date.now() - started} ms\n  ${text.trim().replace(/\n/g, " ")}`);
  } catch (err) {
    console.log(`\n${model} [${lang}]  ✗ ${(err as Error).message.slice(0, 140)}`);
  }
}

async function main() {
  for (const model of models) {
    await run(model, "en");
    await run(model, "hi");
    await run(model, "mr");
  }
}

main();
