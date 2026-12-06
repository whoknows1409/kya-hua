// Checks the Gemini key: lists the models it can use and runs one tiny call
// on each model the app is configured with.
//
// Usage: npx tsx --env-file=.env.local scripts/check-gemini.ts
import { GoogleGenAI } from "@google/genai";
import { generateJson, MODELS } from "../src/lib/ai/gemini";
import { MomentCardSchema } from "../src/lib/content/schema";

async function main() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set (put it in .env.local)");
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const names: string[] = [];
  for await (const m of await ai.models.list()) {
    if (m.name && /gemini/.test(m.name) && m.supportedActions?.includes("generateContent")) names.push(m.name.replace("models/", ""));
  }
  console.log("Gemini models available to this key:\n  " + names.sort().join("\n  "));
  for (const [role, model] of Object.entries(MODELS)) {
    const started = Date.now();
    try {
      const res = await ai.models.generateContent({ model, contents: "Reply with the single word: ready" });
      console.log(`✓ ${role.padEnd(13)} ${model.padEnd(28)} ${Date.now() - started} ms  "${res.text?.trim()}"`);
    } catch (err) {
      console.log(`✗ ${role.padEnd(13)} ${model.padEnd(28)} ${(err as Error).message.slice(0, 160)}`);
    }
  }
  // the card schema must be accepted by the API and the answer must validate
  try {
    const card = await generateJson({
      model: MODELS.gen,
      system: "Write a moment card for a cricket companion app. Side A is India, side B is South Africa.",
      user: "FACTS: India 147/4 after 15 overs, need 30 from 30 balls. Klaasen just hit 24 runs in an over.",
      schema: MomentCardSchema,
      attempts: 2,
    });
    console.log(`✓ structured output with ${MODELS.gen}: "${card.headline}"`);
  } catch (err) {
    console.log(`✗ structured output with ${MODELS.gen}: ${(err as Error).message.slice(0, 300)}`);
  }
}

main();
