// Builds the facts the AI is allowed to use, for any point in a match.
//
// This is the grounding layer: every number and name in a generated card has
// to come from here. Facts only ever describe the match UP TO the given
// ball, so the model cannot be told (and so cannot leak) what happens next.
import { oversText } from "@/lib/cricket/engine";
import type { Moment } from "@/lib/cricket/moments";
import type { Ball, Timeline } from "@/lib/cricket/types";
import { namesFor, type MatchBundle, type Names } from "@/lib/match/bundle";

const pct = (p: number) => Math.round(p * 100);

/** "over 15, ball 6" from the Cricsheet label "14.6". */
export function ballName(label: string): string {
  const [o, b] = label.split(".").map(Number);
  return `over ${o + 1}, ball ${b}`;
}

function wicketText(b: Ball, n: Names, keeperIds: Set<string>): string {
  const w = b.wicket!;
  const fielder = w.fielders[0];
  switch (w.kind) {
    case "caught":
      return fielder
        ? `caught by ${n.full(fielder)}${keeperIds.has(fielder) ? " (the wicketkeeper)" : ""}, bowled by ${n.full(b.bowler)}`
        : `caught, bowled by ${n.full(b.bowler)}`;
    case "caught and bowled":
      return `caught by the bowler, ${n.full(b.bowler)}, off his own bowling`;
    case "bowled":
      return `bowled by ${n.full(b.bowler)} (the ball hit the stumps)`;
    case "lbw":
      return `LBW (leg before wicket: the ball would have hit the stumps but hit the batter's leg first), bowled by ${n.full(b.bowler)}`;
    case "run out":
      return `run out${fielder ? ` by ${n.full(fielder)}` : ""} while running between the wickets`;
    case "stumped":
      return `stumped by the wicketkeeper${fielder ? ` ${n.full(fielder)}` : ""}, bowled by ${n.full(b.bowler)}`;
    default:
      return `out (${w.kind})`;
  }
}

export function ballOutcome(b: Ball, n: Names, keeperIds: Set<string>): string {
  const parts: string[] = [];
  if (b.wicket) parts.push(`WICKET: ${n.full(b.wicket.playerOut)} out, ${wicketText(b, n, keeperIds)}`);
  if (b.six) parts.push("SIX");
  else if (b.four) parts.push("FOUR");
  else if (b.extraType === "wides") parts.push(`wide (${b.runs} run${b.runs === 1 ? "" : "s"} added)`);
  else if (b.extraType === "noballs") parts.push(`no-ball (${b.runs} run${b.runs === 1 ? "" : "s"})`);
  else if (b.extraType === "byes" || b.extraType === "legbyes") parts.push(`${b.runs} ${b.extraType === "byes" ? "bye" : "leg-bye"}${b.runs === 1 ? "" : "s"}`);
  else if (!b.wicket) parts.push(b.runs === 0 ? "no run (dot ball)" : `${b.runs} run${b.runs === 1 ? "" : "s"}`);
  if (b.review) {
    parts.push(
      `${b.review.by} used a review (DRS: the TV umpire re-checks the decision with replays) on ${n.full(b.review.batter)}; the review was ${b.review.successful ? "successful" : "unsuccessful"}`,
    );
  }
  return parts.join("; ");
}

interface BatCard { id: string; runs: number; balls: number; fours: number; sixes: number; out?: string }
interface BowlCard { id: string; balls: number; runs: number; wickets: number }

/** Scorecard of one innings, using only balls up to `at`. */
export function scorecardUpTo(t: Timeline, inning: 1 | 2, at: number, n: Names, keeperIds: Set<string>) {
  const bat = new Map<string, BatCard>();
  const bowl = new Map<string, BowlCard>();
  const fall: string[] = [];
  for (const b of t.balls) {
    if (b.i > at) break;
    if (b.inning !== inning) continue;
    for (const id of [b.batter, b.nonStriker]) if (!bat.has(id)) bat.set(id, { id, runs: 0, balls: 0, fours: 0, sixes: 0 });
    const s = bat.get(b.batter)!;
    s.runs += b.batterRuns;
    if (b.extraType !== "wides") s.balls += 1;
    if (b.four) s.fours += 1;
    if (b.six) s.sixes += 1;
    const bw = bowl.get(b.bowler) ?? { id: b.bowler, balls: 0, runs: 0, wickets: 0 };
    bw.balls = b.bowlerFig.balls;
    bw.runs = b.bowlerFig.runs;
    bw.wickets = b.bowlerFig.wickets;
    bowl.set(b.bowler, bw);
    if (b.wicket) {
      const out = bat.get(b.wicket.playerOut) ?? { id: b.wicket.playerOut, runs: 0, balls: 0, fours: 0, sixes: 0 };
      out.out = wicketText(b, n, keeperIds);
      bat.set(out.id, out);
      fall.push(`${b.score}/${b.wickets} (${n.full(b.wicket.playerOut)}, ${ballName(b.label)})`);
    }
  }
  return {
    batting: [...bat.values()].map(
      (s) => `${n.full(s.id)}: ${s.runs} runs from ${s.balls} balls (${s.fours} fours, ${s.sixes} sixes)${s.out ? `, out: ${s.out}` : ", not out"}`,
    ),
    bowling: [...bowl.values()].map((b) => `${n.full(b.id)}: ${oversText(b.balls)} overs, ${b.runs} runs, ${b.wickets} wickets`),
    fallOfWickets: fall,
    current: bat,
  };
}

function scoreboard(t: Timeline, at: number) {
  const [A, B] = t.teams;
  if (at < 0) return { status: `The match is about to start. ${A} will bat first.` };
  const b = t.balls[at];
  const batting = b.inning === 1 ? A : B;
  const overs = oversText(b.legalBalls);
  const rr = b.legalBalls ? ((b.score * 6) / b.legalBalls).toFixed(2) : "0.00";
  if (b.inning === 1) {
    const done = b.wickets >= 10 || b.ballsLeft === 0 || t.balls[at + 1]?.inning === 2;
    return {
      innings: `First innings: ${A} batting`,
      score: `${A} ${b.score}/${b.wickets} after ${overs} overs (run rate ${rr} per over)`,
      ...(done ? { inningsOver: `${A}'s innings is over: ${b.score}/${b.wickets}. ${B} need ${b.score + 1} runs to win from 20 overs (120 balls).` } : {}),
    };
  }
  const first = t.innings[0];
  const rrr = b.ballsLeft > 0 ? ((b.runsNeeded! * 6) / b.ballsLeft).toFixed(2) : "-";
  return {
    innings: `Second innings: ${batting} chasing`,
    firstInnings: `${A} made ${first.score}/${first.wickets} in ${oversText(first.legalBalls)} overs`,
    score: `${batting} ${b.score}/${b.wickets} after ${overs} overs (run rate ${rr} per over)`,
    chase:
      b.runsNeeded! <= 0
        ? `${B} have reached the target.`
        : `Target ${t.target}. ${B} need ${b.runsNeeded} runs from ${b.ballsLeft} balls (required rate ${rrr} per over), with ${10 - b.wickets} wickets in hand.`,
  };
}

function phaseText(b: Ball | undefined): string {
  if (!b) return "Before the first ball.";
  const over = b.over + 1;
  if (b.phase === "powerplay") return `Powerplay (overs 1-6): only 2 fielders allowed outside the inner circle, so batting is easier. Now in over ${over}.`;
  if (b.phase === "middle") return `Middle overs (7-15): spinners bowl a lot, batters build. Now in over ${over}.`;
  return `Death overs (16-20): the last overs, when batters hit out and every ball counts. Now in over ${over}.`;
}

function winChance(t: Timeline, p: number) {
  const [A, B] = t.teams;
  return `${A} ${pct(p)}%, ${B} ${100 - pct(p)}%`;
}

export function keepersOf(m: MatchBundle): Set<string> {
  return new Set(Object.values(m.squads).flat().filter((p) => p.role.includes("wicketkeeper")).map((p) => p.id));
}

/** Everything known before the first ball. */
export function preMatchFacts(m: MatchBundle) {
  const t = m.timeline;
  const n = namesFor(m);
  const [A, B] = t.teams;
  const squads = Object.fromEntries(
    Object.entries(m.squads).map(([team, ps]) => [team, ps.map((p) => `${p.id} = ${p.name} (${p.role})`)]),
  );
  const form = m.curated.formComplete
    ? Object.fromEntries(
        Object.entries(m.form.players)
          .filter(([, f]) => f.runs >= 20 || f.wickets >= 2)
          .map(([id, f]) => [
            n.full(id),
            [
              f.runs ? `${f.runs} runs in ${f.matches} match${f.matches === 1 ? "" : "es"} (best ${f.highScore})` : "",
              f.wickets ? `${f.wickets} wickets` : "",
            ].filter(Boolean).join(", "),
          ]),
      )
    : undefined;
  return {
    match: {
      title: m.curated.title,
      event: [t.event, t.stage].filter(Boolean).join(", "),
      venue: t.city && !t.venue.includes(t.city) ? `${t.venue}, ${t.city}` : t.venue,
      date: t.date,
      teams: `${A} vs ${B}`,
      toss: `${t.toss.winner} won the toss and chose to ${t.toss.decision}. So ${A} bat first and ${B} chase.`,
      format: "T20: each team bats once, for at most 20 overs (120 balls) or until 10 of its batters are out. The team batting second must pass the first team's score.",
    },
    background: m.curated.facts,
    ...(m.form.venueHistory.length ? { earlierMatchesAtThisGround: m.form.venueHistory.map((v) => `${v.date}: ${v.innings.join(" vs ")}; ${v.result}`) } : {}),
    ...(form ? { tournamentFormBeforeThisMatch: form } : {}),
    conditions: `Our model's par score for these conditions (expected first-innings total, from earlier matches) is about ${Math.round(t.par)}.`,
    squads,
    winChanceBeforeStart: winChance(t, t.wpStart),
  };
}

/** The match state after ball `at` (-1 = before the start). */
export function stateFacts(m: MatchBundle, at: number) {
  const t = m.timeline;
  const n = namesFor(m);
  const keepers = keepersOf(m);
  const b = at >= 0 ? t.balls[at] : undefined;
  const recent = t.balls
    .slice(Math.max(0, at - 11), at + 1)
    .map((x) => `${x.inning === 1 ? t.teams[0] : t.teams[1]} innings, ${ballName(x.label)}: ${n.full(x.bowler)} to ${n.full(x.batter)}: ${ballOutcome(x, n, keepers)}`);
  const cards = ([1, 2] as const)
    .filter((inn) => (b ? inn <= b.inning : false))
    .map((inn) => ({ inning: inn, team: t.teams[inn - 1], ...scorecardUpTo(t, inn, at, n, keepers) }));
  const current = b ? cards.find((c) => c.inning === b.inning) : undefined;
  const atCrease = b && current
    ? [b.batter, b.nonStriker]
        .filter((id) => !current.current.get(id)?.out)
        .map((id) => {
          const s = current.current.get(id);
          return `${n.full(id)}: ${s?.runs ?? 0} from ${s?.balls ?? 0} balls`;
        })
    : [];
  return {
    scoreboard: scoreboard(t, at),
    phase: phaseText(b),
    winChanceNow: winChance(t, b ? b.wpA : t.wpStart),
    ...(b
      ? {
          atTheCrease: atCrease,
          currentBowler: `${n.full(b.bowler)}: ${oversText(b.bowlerFig.balls)} overs, ${b.bowlerFig.runs} runs, ${b.bowlerFig.wickets} wickets`,
          partnership: b.wicket ? "A wicket just fell, so a new partnership starts." : `Current partnership: ${b.partnership.runs} runs from ${b.partnership.balls} balls`,
          lastBalls: recent,
          scorecards: cards.map((c) => ({ innings: `${c.team} batting`, batting: c.batting, bowling: c.bowling, fallOfWickets: c.fallOfWickets })),
        }
      : {}),
  };
}

function momentText(m: MatchBundle, mo: Moment): string {
  const t = m.timeline;
  const n = namesFor(m);
  const keepers = keepersOf(m);
  const [A, B] = t.teams;
  const b = mo.at >= 0 ? t.balls[mo.at] : undefined;
  switch (mo.kind) {
    case "start":
      return "The match is about to begin.";
    case "powerplay_end":
      return `The powerplay (first 6 overs) of ${b!.inning === 1 ? A : B}'s innings has just ended.`;
    case "death_overs":
      return `15 overs are done in ${b!.inning === 1 ? A : B}'s innings: the last 5 overs (the "death overs") start now.`;
    case "final_over":
      return `The final over is next: ${B} need ${b!.runsNeeded} runs from the last ${b!.ballsLeft} balls.`;
    case "innings_break":
      return `${A}'s innings is over at ${b!.score}/${b!.wickets}. Innings break. ${B} need ${b!.score + 1} to win.`;
    case "result":
      return `The match is over. ${t.result.winner} won by ${t.result.margin}.${t.playerOfMatch.length ? ` Player of the match: ${t.playerOfMatch.map(n.full).join(", ")}.` : ""}`;
    case "big_over": {
      const [from, to] = mo.span!;
      const balls = t.balls.slice(from, to + 1);
      const runs = balls.reduce((s, x) => s + x.runs, 0);
      const wkts = balls.filter((x) => x.wicket).length;
      return `Over ${b!.over + 1}, bowled by ${n.full(b!.bowler)}, just ended: ${runs} runs and ${wkts} wicket${wkts === 1 ? "" : "s"}. Ball by ball: ${balls.map((x) => ballOutcome(x, n, keepers)).join(" | ")}.`;
    }
    case "milestone":
      return `${n.full(b!.batter)} has reached ${Math.floor(b!.striker.runs / 50) * 50} runs (a "fifty") — now ${b!.striker.runs} from ${b!.striker.balls} balls. This ball: ${ballOutcome(b!, n, keepers)}.`;
    default:
      return `${ballName(b!.label)}: ${n.full(b!.bowler)} to ${n.full(b!.batter)}: ${ballOutcome(b!, n, keepers)}.`;
  }
}

/** Facts for one moment card. */
export function momentFacts(m: MatchBundle, mo: Moment) {
  const t = m.timeline;
  const b = mo.at >= 0 ? t.balls[mo.at] : undefined;
  const swing = Math.abs(pct(mo.wpAfter) - pct(mo.wpBefore));
  const note = b ? m.curated.ballNotes[`${b.inning}:${b.label}`] : undefined;
  const gainer = mo.wpAfter > mo.wpBefore ? t.teams[0] : t.teams[1];
  return {
    thisMoment: {
      kind: mo.kind,
      description: momentText(m, mo),
      ...(note ? { extraDetail: note } : {}),
      winChanceBefore: winChance(t, mo.wpBefore),
      winChanceAfter: winChance(t, mo.wpAfter),
      swing: swing >= 1 ? `${swing} percentage points towards ${gainer}${swing >= 15 ? " (a huge swing)" : swing >= 7 ? " (a big swing)" : ""}` : "no real change in win chance",
    },
    ...stateFacts(m, mo.at),
  };
}

/** The big moments so far, in order, as plain descriptions (for live answers). */
export function storySoFar(m: MatchBundle, at: number): string[] {
  return m.moments
    .filter((mo) => mo.at <= at && mo.kind !== "start")
    .map((mo) => momentText(m, mo))
    .slice(-15);
}

/** Facts for a catch-up: what happened between two points in the match. */
export function rangeFacts(m: MatchBundle, from: number, to: number) {
  const t = m.timeline;
  const n = namesFor(m);
  const keepers = keepersOf(m);
  const balls = t.balls.slice(Math.max(0, from + 1), to + 1);
  const important = balls.filter((b) => b.wicket || b.six || b.four || b.review);
  const wpFrom = from >= 0 ? t.balls[from].wpA : t.wpStart;
  const wpTo = to >= 0 ? t.balls[to].wpA : t.wpStart;
  return {
    missed: {
      balls: balls.length,
      runs: balls.reduce((s, b) => s + b.runs, 0),
      wickets: balls.filter((b) => b.wicket).map((b) => `${n.full(b.wicket!.playerOut)} (${ballName(b.label)})`),
      keyBalls: important.slice(-12).map((b) => `${ballName(b.label)}: ${n.full(b.bowler)} to ${n.full(b.batter)}: ${ballOutcome(b, n, keepers)}`),
      inningsChanged: balls.some((b) => b.inning === 2) && (from < 0 || t.balls[from]?.inning === 1),
      winChanceWhenTheyLookedAway: winChance(t, wpFrom),
      winChanceNow: winChance(t, wpTo),
    },
    ...stateFacts(m, to),
  };
}
