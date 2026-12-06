import { describe, expect, it } from "vitest";
import type { Briefing, MomentCard } from "./schema";
import { offlineAnswer, type OfflineContext } from "./offline";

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
};

describe("offline answers", () => {
  it("explains a cricket word the cards already explained", () => {
    expect(offlineAnswer("what is drs?", ctx)).toBe("A TV replay check of the umpire's decision.");
  });

  it("answers the suggested questions from the latest card and the briefing", () => {
    expect(offlineAnswer("Why is everyone so tense?", ctx)).toBe("Klaasen hits six: why B feel");
    expect(offlineAnswer("Who should I watch now?", ctx)).toBe("Jasprit Bumrah: the yorker at the stumps");
  });

  it("falls back to the latest moment, with a note", () => {
    expect(offlineAnswer("who will win?", ctx)).toBe("Live answers are resting. Klaasen hits six. Klaasen hits six: why");
    expect(offlineAnswer("anything", { ...ctx, latest: [] })).toBe("Live answers are resting.");
  });
});
