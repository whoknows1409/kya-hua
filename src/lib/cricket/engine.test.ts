import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildTimeline } from "./engine";
import { detectChapters, detectMoments } from "./moments";
import type { CsMatch } from "./types";

const load = (id: string) =>
  JSON.parse(readFileSync(path.resolve(import.meta.dirname, `../../../data/cricsheet/${id}.json`), "utf8")) as CsMatch;

// Real scorecards, to check the engine against.
const cases = [
  { id: "1415755", par: 147.5, first: ["India", 176, 7], second: ["South Africa", 169, 8], target: 177, winnerBattedFirst: true },
  { id: "1415719", par: 120.4, first: ["India", 119, 10], second: ["Pakistan", 113, 7], target: 120, winnerBattedFirst: true },
] as const;

describe.each(cases)("match $id", (c) => {
  const t = buildTimeline(load(c.id), c.id, c.par);

  it("reproduces the scorecard", () => {
    expect([t.innings[0].team, t.innings[0].score, t.innings[0].wickets]).toEqual(c.first);
    expect([t.innings[1].team, t.innings[1].score, t.innings[1].wickets]).toEqual(c.second);
    expect(t.target).toBe(c.target);
    expect(t.teams[0]).toBe(c.first[0]);
  });

  it("keeps the state consistent ball by ball", () => {
    let prev = { inning: 1, score: 0, legal: 0, wickets: 0 };
    for (const b of t.balls) {
      if (b.inning !== prev.inning) prev = { inning: b.inning, score: 0, legal: 0, wickets: 0 };
      expect(b.score).toBe(prev.score + b.runs);
      expect(b.legalBalls).toBe(prev.legal + (b.legal ? 1 : 0));
      expect(b.ballsLeft).toBe(120 - b.legalBalls);
      expect(b.wpA).toBeGreaterThanOrEqual(0);
      expect(b.wpA).toBeLessThanOrEqual(1);
      if (b.inning === 2) expect(b.runsNeeded).toBe(c.target - b.score);
      prev = { inning: b.inning, score: b.score, legal: b.legalBalls, wickets: b.wickets };
    }
  });

  it("ends with the real winner certain", () => {
    expect(t.balls.at(-1)!.wpA).toBe(c.winnerBattedFirst ? 1 : 0);
  });

  it("picks a sensible set of moments", () => {
    const moments = detectMoments(t);
    expect(moments[0].kind).toBe("start");
    expect(moments.at(-1)!.kind).toBe("result");
    expect(moments.length).toBeGreaterThan(25);
    expect(moments.length).toBeLessThan(50);
    expect(new Set(moments.map((m) => m.id)).size).toBe(moments.length);
    for (let k = 1; k < moments.length; k++) expect(moments[k].at).toBeGreaterThanOrEqual(moments[k - 1].at);
    // every wicket that swung the match by 8+ points gets a card
    for (const b of t.balls) {
      const before = b.i === 0 ? t.wpStart : t.balls[b.i - 1].wpA;
      if (b.wicket && Math.abs(b.wpA - before) >= 0.08) expect(moments.some((m) => m.at === b.i)).toBe(true);
    }
  });

  it("offers chapters in match order", () => {
    const ch = detectChapters(t);
    expect(ch[0].id).toBe("start");
    expect(ch.map((x) => x.at)).toEqual([...ch.map((x) => x.at)].sort((a, b) => a - b));
    // both innings can be reached, and each chapter knows its innings
    expect(ch.filter((x) => x.inning === 1).map((x) => x.id)).toEqual(["start", "powerplay", "last5_first"]);
    expect(ch.some((x) => x.inning === 2 && x.id === "chase")).toBe(true);
    for (const x of ch) if (x.at >= 0) expect(t.balls[x.at + 1].inning).toBe(x.inning);
  });
});
