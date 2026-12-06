import { describe, expect, it } from "vitest";
import type { Briefing, MomentCard } from "./schema";
import { offlineAnswer, type OfflineContext } from "./offline";
import { matchContext } from "@/lib/cricket/context";
import { getBundle } from "@/lib/match/registry";

const card = (headline: string, terms: MomentCard["terms"] = []): MomentCard => ({
  headline,
  what: `${headline}: what`,
  why: `${headline}: why`,
  sides: {
    A: { mood: "tense", feel: "A feel", say: "A say" },
    B: { mood: "hopeful", feel: "B feel", say: "B say" },
  },
  terms,
});

const briefing = {
  cast: [
    { player: "JJ Bumrah", tagline: "t", story: "s", watchFor: "the yorker at the stumps" },
    { player: "V Kohli", tagline: "t", story: "s", watchFor: "how long he bats" },
  ],
} as unknown as Briefing;

const ctx: OfflineContext = {
  latest: [card("Klaasen hits six", [{ term: "DRS", meaning: "A TV replay check of the umpire's decision." }]), card("Older")],
  briefing,
  involved: ["H Klaasen", "DA Miller", "JJ Bumrah"],
  nameOf: (id) => ({ "JJ Bumrah": "Jasprit Bumrah" })[id] ?? id,
  side: "B",
  suggestions: { tense: "Why is everyone so tense?", watch: "Who should I watch now?", score: "Is this a good score?" },
  note: "Live answers are resting.",
  current: "South Africa need 27 from 26 balls. Estimated win chance: 89%.",
  previousLabel: "Earlier moment",
};

describe("offline answers", () => {
  it("explains a cricket word the cards already explained", () => {
    expect(offlineAnswer("what is drs?", ctx)).toBe("A TV replay check of the umpire's decision.");
  });

  it("answers current-state questions from the engine and player questions from the briefing", () => {
    expect(offlineAnswer("Why is everyone so tense?", ctx)).toBe(ctx.current);
    expect(offlineAnswer("Who should I watch now?", ctx)).toBe("Jasprit Bumrah: the yorker at the stumps");
  });

  it("falls back to the latest moment, with a note", () => {
    expect(offlineAnswer("who will win?", ctx)).toBe(`${ctx.current}\n\nEarlier moment: Klaasen hits six. Klaasen hits six: what`);
    expect(offlineAnswer("anything", { ...ctx, latest: [] })).toBe(`${ctx.note} ${ctx.current}`);
  });

  it("does not reuse stale card numbers for the score at 15.4 overs", () => {
    const timeline = getBundle("1415755")!.timeline;
    const current = matchContext(timeline, 223, "en").summary;
    const old = { ...card("Klaasen fifty"), why: "27 from 28 balls, 91% chance" };
    const answer = offlineAnswer(ctx.suggestions.score, { ...ctx, latest: [old], current });
    expect(answer).toContain("27 from 26 balls");
    expect(answer).toContain("89%");
    expect(answer).not.toContain("28 balls");
    expect(answer).not.toContain("91%");
  });

  it("does not reveal the result before the final ball", () => {
    const timeline = getBundle("1415755")!.timeline;
    expect(matchContext(timeline, 223, "en").result).toBe("");
    expect(matchContext(timeline, timeline.balls.length - 1, "en").result).toBe("India win by 7 runs");
  });
});
