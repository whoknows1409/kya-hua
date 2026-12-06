// Turns a Cricsheet match into a ball-by-ball timeline with the full match
// state and win chance after every delivery. Pure and deterministic: the
// same code runs in the build script, the tests and (for live mode) the app.
import type {
  Ball,
  BatterFigures,
  BowlerFigures,
  CsDelivery,
  CsMatch,
  ExtraType,
  InningsSummary,
  Phase,
  Timeline,
} from "./types";
import { winProbChase, winProbInning1 } from "./winprob";

const NOT_A_DISMISSAL = new Set(["retired hurt", "retired not out"]);
const NOT_BOWLER_WICKET = new Set(["run out", "retired hurt", "retired not out", "retired out", "obstructing the field"]);

export function phaseOf(over: number): Phase {
  if (over < 6) return "powerplay";
  if (over < 15) return "middle";
  return "death";
}

function extraTypeOf(d: CsDelivery): ExtraType | undefined {
  const e = d.extras ?? {};
  if (e.wides) return "wides";
  if (e.noballs) return "noballs";
  if (e.penalty) return "penalty";
  if (e.byes) return "byes";
  if (e.legbyes) return "legbyes";
  return undefined;
}

export function buildTimeline(cs: CsMatch, matchId: string, par: number): Timeline {
  const innings = cs.innings.filter((i) => !i.super_over);
  if (innings.length !== 2) throw new Error(`${matchId}: expected 2 innings, got ${innings.length}`);
  const teams: [string, string] = [innings[0].team, innings[1].team];

  const balls: Ball[] = [];
  const summaries: InningsSummary[] = [];
  let target = 0;

  innings.forEach((inn, idx) => {
    const inning = (idx + 1) as 1 | 2;
    const batters = new Map<string, BatterFigures>();
    const bowlers = new Map<string, BowlerFigures>();
    let score = 0;
    let wickets = 0;
    let legalBalls = 0;
    let partnership = { runs: 0, balls: 0 };
    let currentOver = -1;
    let legalInOver = 0; // counted per over: umpires occasionally miscount an over
    const deliveries = inn.overs.flatMap((o) => o.deliveries.map((d) => ({ over: o.over, d })));

    deliveries.forEach(({ over, d }, k) => {
      if (over !== currentOver) {
        currentOver = over;
        legalInOver = 0;
      }
      const extraType = extraTypeOf(d);
      const legal = extraType !== "wides" && extraType !== "noballs";
      const label = `${over}.${legalInOver + 1}`;
      if (legal) legalInOver += 1;

      const bat = batters.get(d.batter) ?? { name: d.batter, runs: 0, balls: 0, fours: 0, sixes: 0 };
      const four = d.runs.batter === 4 && !d.runs.non_boundary;
      const six = d.runs.batter === 6 && !d.runs.non_boundary;
      bat.runs += d.runs.batter;
      if (extraType !== "wides") bat.balls += 1;
      if (four) bat.fours += 1;
      if (six) bat.sixes += 1;
      batters.set(d.batter, bat);

      const bowl = bowlers.get(d.bowler) ?? { name: d.bowler, balls: 0, runs: 0, wickets: 0 };
      const e = d.extras ?? {};
      bowl.runs += d.runs.total - (e.byes ?? 0) - (e.legbyes ?? 0) - (e.penalty ?? 0);
      if (legal) bowl.balls += 1;

      score += d.runs.total;
      if (legal) legalBalls += 1;
      partnership.runs += d.runs.total;
      if (legal) partnership.balls += 1;

      let wicket: Ball["wicket"];
      for (const w of d.wickets ?? []) {
        if (NOT_A_DISMISSAL.has(w.kind)) continue;
        wickets += 1;
        if (!NOT_BOWLER_WICKET.has(w.kind)) bowl.wickets += 1;
        wicket = {
          kind: w.kind,
          playerOut: w.player_out,
          fielders: (w.fielders ?? []).map((f) => f.name ?? "substitute"),
        };
      }
      bowlers.set(d.bowler, bowl);
      const partnershipAfter = { ...partnership };
      if (wicket) partnership = { runs: 0, balls: 0 };

      const ballsLeft = 120 - legalBalls;
      const isLastOfInnings = k === deliveries.length - 1;
      let wpA: number;
      let runsNeeded: number | undefined;
      if (inning === 1) {
        if (isLastOfInnings || wickets >= 10 || ballsLeft <= 0) {
          wpA = 1 - winProbChase(score + 1, 10, 120, par);
        } else {
          wpA = winProbInning1(score, 10 - wickets, ballsLeft, par);
        }
      } else {
        runsNeeded = target - score;
        wpA = 1 - winProbChase(runsNeeded, 10 - wickets, ballsLeft, par);
      }

      balls.push({
        i: balls.length,
        inning,
        over,
        label,
        batter: d.batter,
        bowler: d.bowler,
        nonStriker: d.non_striker,
        runs: d.runs.total,
        batterRuns: d.runs.batter,
        extras: d.runs.extras,
        extraType,
        legal,
        four,
        six,
        wicket,
        review: d.review
          ? { by: d.review.by, batter: d.review.batter, successful: d.review.decision === "upheld" }
          : undefined,
        score,
        wickets,
        legalBalls,
        ballsLeft,
        target: inning === 2 ? target : undefined,
        runsNeeded,
        striker: { ...bat },
        bowlerFig: { ...bowl },
        partnership: partnershipAfter,
        phase: phaseOf(over),
        wpA: Math.round(wpA * 10000) / 10000,
      });
    });

    const byRuns = [...batters.values()].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
    const byWickets = [...bowlers.values()].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs);
    summaries.push({
      team: inn.team,
      score,
      wickets,
      legalBalls,
      topBatters: byRuns.slice(0, 3),
      topBowlers: byWickets.slice(0, 3),
    });
    if (inning === 1) target = inn.target?.runs ?? score + 1;
  });

  const second = innings[1];
  if (second.target) target = second.target.runs;
  const { outcome } = cs.info;
  const margin = outcome.by?.runs
    ? `${outcome.by.runs} runs`
    : outcome.by?.wickets
      ? `${outcome.by.wickets} wickets`
      : outcome.result ?? "";

  return {
    matchId,
    teams,
    toss: cs.info.toss,
    event: cs.info.event?.name ?? "",
    stage: cs.info.event?.stage ?? (cs.info.event?.match_number ? `Match ${cs.info.event.match_number}` : ""),
    venue: cs.info.venue ?? "",
    city: cs.info.city ?? "",
    date: cs.info.dates[0],
    par,
    target,
    wpStart: Math.round(winProbInning1(0, 10, 120, par) * 10000) / 10000,
    balls,
    innings: [summaries[0], summaries[1]],
    result: { winner: outcome.winner ?? "", margin },
    playerOfMatch: cs.info.player_of_match ?? [],
  };
}

/** Overs notation for a count of legal balls, e.g. 93 -> "15.3". */
export function oversText(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`.replace(/\.0$/, "");
}
