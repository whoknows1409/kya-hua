// What the AI writes, and what the UI reads. Zod validates every generated
// card, and the same schemas are sent to Gemini as the required JSON shape.
import { z } from "zod";

export const LANGS = ["en", "hi", "mr", "hinglish"] as const;
export const LEVELS = ["new", "basics"] as const;
export const MOODS = ["celebrate", "hopeful", "tense", "worried", "gutted", "calm"] as const;
export const INTERESTS = ["movies", "gaming", "exams", "food", "music"] as const;

export type Lang = (typeof LANGS)[number];
export type Level = (typeof LEVELS)[number];
export type Mood = (typeof MOODS)[number];
export type Interest = (typeof INTERESTS)[number];
/** "A" = the team batting first, "B" = the chasing team. */
export type Side = "A" | "B";

const text = (max: number) => z.string().trim().min(1).max(max);

export const SideViewSchema = z.object({
  mood: z.enum(MOODS).describe("How a fan of this team feels right now"),
  feel: text(120).describe("One short line telling this team's fan how to feel, and whether to look up from the phone"),
  say: text(140).describe("One natural line this fan can say out loud to the friends watching, specific to this moment"),
});

export const TermSchema = z.object({
  term: text(40).describe("A cricket word used in this card, as written in the card"),
  meaning: text(160).describe("What it means, in one plain sentence, tied to this match"),
});

export const MomentCardSchema = z.object({
  headline: text(80).describe("At most 8 words. The emotional headline of this moment"),
  what: text(240).describe("What just happened, in one plain sentence"),
  why: text(360).describe("Why it matters for who wins, in one or two sentences"),
  sides: z.object({ A: SideViewSchema, B: SideViewSchema }),
  terms: z.array(TermSchema).max(2).describe("Up to 2 cricket words used above that an occasional fan may not know"),
});

export const CastMemberSchema = z.object({
  player: text(60).describe("The player's id exactly as given in the squads list"),
  tagline: text(80).describe("At most 6 words, like a character introduction"),
  story: text(300).describe("Two sentences: who they are and why to care today, using only the facts given"),
  watchFor: text(160).describe("One line: what to watch for when this player is involved"),
});

export const BriefingSchema = z.object({
  hook: text(140).describe("One line: why this match is a big deal"),
  stakes: text(400).describe("Two or three sentences on what is at stake, for someone who doesn't follow cricket"),
  teamPitch: z.object({
    A: text(160).describe("One line: why you might support the team batting first"),
    B: text(160).describe("One line: why you might support the chasing team"),
  }),
  howToWatch: text(400).describe("How this kind of match works, in two or three simple sentences, at the reader's level"),
  cast: z.array(CastMemberSchema).min(3).max(4),
});

export type SideView = z.infer<typeof SideViewSchema>;
export type MomentCard = z.infer<typeof MomentCardSchema>;
export type Briefing = z.infer<typeof BriefingSchema>;

export interface CardSet {
  matchId: string;
  lang: Lang;
  level: Level;
  model: string;
  generatedAt: string;
  briefing: Briefing;
  cards: Record<string, MomentCard>;
}

export interface Profile {
  matchId: string;
  side: Side;
  lang: Lang;
  level: Level;
  interest?: Interest;
}

export const ProfileSchema = z.object({
  matchId: z.string().regex(/^\d{4,10}$/),
  side: z.enum(["A", "B"]),
  lang: z.enum(LANGS),
  level: z.enum(LEVELS),
  interest: z.enum(INTERESTS).optional(),
});

/** JSON Schema for Gemini's structured output (without the "$schema" key, which the API doesn't need). */
export function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const out = { ...(z.toJSONSchema(schema, { target: "draft-7" }) as Record<string, unknown>) };
  delete out.$schema;
  return out;
}
