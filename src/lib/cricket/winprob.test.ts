import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { winProbChase, winProbInning1 } from "./winprob";

// Written by pipeline/scripts/train_winprob.py from held-out matches.
const vectors = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../../pipeline/out/winprob_vectors.json"), "utf8"),
) as { inning: 1 | 2; runs?: number; runs_needed?: number; wickets_left: number; balls_left: number; par: number; p: number }[];

describe("win probability", () => {
  it("matches the Python model on held-out states", () => {
    expect(vectors.length).toBeGreaterThan(100);
    for (const v of vectors) {
      const p =
        v.inning === 1
          ? winProbInning1(v.runs!, v.wickets_left, v.balls_left, v.par)
          : winProbChase(v.runs_needed!, v.wickets_left, v.balls_left, v.par);
      expect(p).toBeCloseTo(v.p, 6);
    }
  });

  it("settles finished chases exactly", () => {
    expect(winProbChase(0, 3, 10, 160)).toBe(1);
    expect(winProbChase(5, 0, 10, 160)).toBe(0);
    expect(winProbChase(5, 4, 0, 160)).toBe(0);
  });

  it("behaves like cricket", () => {
    // more runs needed -> lower chance; more wickets in hand -> higher chance
    expect(winProbChase(30, 6, 30, 160)).toBeGreaterThan(winProbChase(50, 6, 30, 160));
    expect(winProbChase(30, 8, 30, 160)).toBeGreaterThan(winProbChase(30, 3, 30, 160));
    // the same chase is harder where runs are scarce (lower par)
    expect(winProbChase(40, 6, 36, 120)).toBeLessThan(winProbChase(40, 6, 36, 180));
    // first innings: being ahead of par helps the batting side
    expect(winProbInning1(100, 7, 48, 150)).toBeGreaterThan(winProbInning1(70, 7, 48, 150));
  });
});
