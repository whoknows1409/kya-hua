// "Kya hua?": what happened while you looked away, told for you.
import { z } from "zod";
import { rangeFacts } from "@/lib/ai/facts";
import { streamLive } from "@/lib/ai/gemini";
import { catchupPrompt } from "@/lib/ai/prompts";
import { cacheGet, errorResponse, streamResponse, textResponse } from "@/lib/server/guard";
import { at, background, inRange, parseLive, profileKey, ProfileSchema } from "@/lib/server/live";

export const maxDuration = 30;

const Body = z.object({ profile: ProfileSchema, from: at, to: at });

export async function POST(req: Request) {
  const parsed = await parseLive(req, Body);
  if (!parsed.ok) return parsed.response;
  const { body, bundle } = parsed;
  if (!inRange(bundle, body.from, body.to) || body.to < body.from) return errorResponse(400, "Invalid range");

  const key = `catchup:${profileKey(body.profile)}:${body.from}:${body.to}`;
  const cached = await cacheGet(key);
  if (cached) return textResponse(cached);

  const { lang, level, side, interest } = body.profile;
  const facts = { ...background(bundle), ...rangeFacts(bundle, body.from, body.to) };
  try {
    const chunks = await streamLive({
      system: catchupPrompt(lang, level, side, bundle.timeline.teams, interest),
      user: `FACTS:\n${JSON.stringify(facts)}`,
      signal: req.signal,
    });
    return streamResponse(chunks, key);
  } catch {
    return errorResponse(502, "The AI is unavailable right now");
  }
}
