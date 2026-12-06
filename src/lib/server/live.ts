// Shared request handling for the live AI routes.
import { z } from "zod";
import { preMatchFacts } from "@/lib/ai/facts";
import { hasGeminiKey } from "@/lib/ai/gemini";
import { ProfileSchema, type Profile } from "@/lib/content/schema";
import type { MatchBundle } from "@/lib/match/bundle";
import { getBundle } from "@/lib/match/registry";
import { allowed, errorResponse } from "./guard";

export type Parsed<T> = { ok: true; body: T; bundle: MatchBundle } | { ok: false; response: Response };

/** Validates the body, finds the match, and applies the rate limit. */
export async function parseLive<T extends { profile: Profile }>(req: Request, schema: z.ZodType<T>): Promise<Parsed<T>> {
  if (!hasGeminiKey()) return { ok: false, response: errorResponse(503, "AI is not configured") };
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, response: errorResponse(400, "Body must be JSON") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, response: errorResponse(400, "Invalid request") };
  const bundle = getBundle(parsed.data.profile.matchId);
  if (!bundle) return { ok: false, response: errorResponse(404, "Unknown match") };
  if (!(await allowed(req))) return { ok: false, response: errorResponse(429, "Too many questions. Try again in a minute.") };
  return { ok: true, body: parsed.data, bundle };
}

export const at = z.number().int().min(-1).max(400);
export { ProfileSchema };

/** The background a live answer needs, without the full squads and form tables. */
export function background(m: MatchBundle) {
  const pre = preMatchFacts(m);
  return { match: pre.match, background: pre.background, conditions: pre.conditions };
}

export function profileKey(p: Profile): string {
  return `${p.matchId}:${p.lang}:${p.level}:${p.side}:${p.interest ?? "-"}`;
}

export function inRange(m: MatchBundle, ...positions: number[]): boolean {
  return positions.every((p) => p >= -1 && p < m.timeline.balls.length);
}
