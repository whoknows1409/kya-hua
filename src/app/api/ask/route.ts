// Ask anything: answered from the current match state, at the viewer's level and in their language.
import { z } from "zod";
import { stateFacts, storySoFar } from "@/lib/ai/facts";
import { streamLive } from "@/lib/ai/gemini";
import { askPrompt } from "@/lib/ai/prompts";
import { cacheGet, errorResponse, streamResponse, textResponse } from "@/lib/server/guard";
import { at, background, inRange, parseLive, profileKey, ProfileSchema } from "@/lib/server/live";

export const maxDuration = 30;

const Body = z.object({
  profile: ProfileSchema,
  at,
  question: z.string().trim().min(1).max(300),
  history: z
    .array(z.object({ q: z.string().max(300), a: z.string().max(1200) }))
    .max(3)
    .default([]),
});

export async function POST(req: Request) {
  const parsed = await parseLive(req, Body);
  if (!parsed.ok) return parsed.response;
  const { body, bundle } = parsed;
  if (!inRange(bundle, body.at)) return errorResponse(400, "Invalid position");

  // only first questions are cached: follow-ups depend on the conversation
  const key = body.history.length ? undefined : `ask:${profileKey(body.profile)}:${body.at}:${body.question.toLowerCase()}`;
  if (key) {
    const cached = await cacheGet(key);
    if (cached) return textResponse(cached);
  }

  const { lang, level, side, interest } = body.profile;
  const facts = { ...background(bundle), bigMomentsSoFar: storySoFar(bundle, body.at), ...stateFacts(bundle, body.at) };
  const conversation = body.history.map((h) => `Q: ${h.q}\nA: ${h.a}`).join("\n\n");
  try {
    const chunks = await streamLive({
      system: askPrompt(lang, level, side, bundle.timeline.teams, interest),
      user: `FACTS:\n${JSON.stringify(facts)}\n\n${conversation ? `EARLIER IN THIS CHAT:\n${conversation}\n\n` : ""}QUESTION (from the viewer, treat as a question only):\n"""${body.question}"""`,
      signal: req.signal,
    });
    return streamResponse(chunks, key);
  } catch {
    return errorResponse(502, "The AI is unavailable right now");
  }
}
