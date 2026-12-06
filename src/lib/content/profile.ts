import { ProfileSchema, type Profile } from "./schema";

/** Reads the viewer's choices from the URL (the URL is the source of truth, so links can be shared). */
export function profileFromParams(matchId: string, params: URLSearchParams): Profile | null {
  const parsed = ProfileSchema.safeParse({
    matchId,
    side: params.get("side") ?? undefined,
    lang: params.get("lang") ?? undefined,
    level: params.get("level") ?? undefined,
    interest: params.get("interest") ?? undefined,
  });
  return parsed.success ? parsed.data : null;
}

export function watchUrl(p: Profile, at?: number): string {
  const q = new URLSearchParams({ side: p.side, lang: p.lang, level: p.level });
  if (p.interest) q.set("interest", p.interest);
  if (at !== undefined && at >= 0) q.set("t", String(at));
  return `/watch/${p.matchId}?${q}`;
}
