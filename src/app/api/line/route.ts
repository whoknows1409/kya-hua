// "Another line": a fresh thing to say out loud to the friends watching.
import { z } from "zod";
import { stateFacts } from "@/lib/ai/facts";
import { liveJson } from "@/lib/ai/gemini";
import { linePrompt } from "@/lib/ai/prompts";
import { errorResponse } from "@/lib/server/guard";
import { at, background, inRange, parseLive, ProfileSchema } from "@/lib/server/live";

export const maxDuration = 20;

const Body = z.object({ profile: ProfileSchema, at, used: z.array(z.string().max(200)).max(10).default([]) });
const Line = z.object({ line: z.string().trim().min(1).max(160) });

export async function POST(req: Request) {
  const parsed = await parseLive(req, Body);
  if (!parsed.ok) return parsed.response;
  const { body, bundle } = parsed;
  if (!inRange(bundle, body.at)) return errorResponse(400, "Invalid position");
  const { lang, side } = body.profile;
  const facts = { ...background(bundle), ...stateFacts(bundle, body.at) };
  try {
    const out = await liveJson({
      system: linePrompt(lang, side, bundle.timeline.teams),
      user: `FACTS:\n${JSON.stringify(facts)}\n\nLINES ALREADY USED (write something different):\n${body.used.map((l) => `- ${l}`).join("\n")}`,
      schema: Line,
      temperature: 1,
    });
    return Response.json(out, { headers: { "cache-control": "no-store" } });
  } catch {
    return errorResponse(502, "The AI is unavailable right now");
  }
}
