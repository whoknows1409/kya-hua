// "Explain with movies / gaming / ...": the stakes of one moment, through something the viewer loves.
import { z } from "zod";
import { momentFacts } from "@/lib/ai/facts";
import { streamLive } from "@/lib/ai/gemini";
import { analogyPrompt } from "@/lib/ai/prompts";
import { cacheGet, errorResponse, streamResponse, textResponse } from "@/lib/server/guard";
import { background, parseLive, profileKey, ProfileSchema } from "@/lib/server/live";

export const maxDuration = 30;

const Body = z.object({ profile: ProfileSchema, momentId: z.string().max(40) });

export async function POST(req: Request) {
  const parsed = await parseLive(req, Body);
  if (!parsed.ok) return parsed.response;
  const { body, bundle } = parsed;
  const { lang, level, interest, side } = body.profile;
  if (!interest) return errorResponse(400, "No interest chosen");
  const moment = bundle.moments.find((m) => m.id === body.momentId);
  if (!moment) return errorResponse(404, "Unknown moment");

  const key = `analogy:${profileKey(body.profile)}:${moment.id}`;
  const cached = await cacheGet(key);
  if (cached) return textResponse(cached);

  const team = side === "A" ? bundle.timeline.teams[0] : bundle.timeline.teams[1];
  const facts = { ...background(bundle), ...momentFacts(bundle, moment) };
  try {
    const chunks = await streamLive({
      system: analogyPrompt(lang, level, interest),
      user: `The viewer supports ${team}.\n\nFACTS:\n${JSON.stringify(facts)}`,
      maxOutputTokens: 300,
      signal: req.signal,
    });
    return streamResponse(chunks, key);
  } catch {
    return errorResponse(502, "The AI is unavailable right now");
  }
}
