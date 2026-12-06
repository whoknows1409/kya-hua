// Picks the moments worth telling an occasional fan about.
//
// The core signal is how much a ball moved the win chance (in percentage
// points). Events (wickets, sixes, reviews, fifties) get a bonus, scaled by
// how close the match is: a wicket in a 50-50 chase matters more than a
// tail-ender falling when the result is settled. Structural moments
// (start, end of powerplay, innings break, last overs, result) are always
// included, so the feed also explains the shape of the match.
import type { Ball, Timeline } from "./types";

export type MomentKind =
  | "start"
  | "wicket"
  | "six"
  | "four"
  | "review"
  | "milestone"
  | "swing"
  | "big_over"
  | "powerplay_end"
  | "innings_break"
  | "death_overs"
  | "final_over"
  | "result";

export interface Moment {
  id: string;
  kind: MomentKind;
  /** The moment appears once ball `at` has been played; -1 = before the first ball. */
  at: number;
  inning: 1 | 2;
  importance: number;
  /** Team batting first: win chance before and after, 0-1. */
  wpBefore: number;
  wpAfter: number;
  /** Balls this moment covers (for big overs), as [from, to] indices. */
  span?: [number, number];
}

export interface Chapter {
  id: "start" | "powerplay" | "last5_first" | "chase" | "turn" | "last5" | "final_over";
  /** The innings this chapter lands in, so the list can say whose batting it is. */
  inning: 1 | 2;
  /** Seek target: the player shows everything up to and including this index. */
  at: number;
}

export const STRUCTURAL: ReadonlySet<MomentKind> = new Set([
  "start",
  "powerplay_end",
  "innings_break",
  "death_overs",
  "final_over",
  "result",
]);

const PER_INNINGS = { 1: 11, 2: 15 } as const;
const MIN_SCORE = 3;
const MIN_GAP = 3; // balls between two ball moments, unless both are huge
const HUGE = 9;

function wpBeforeBall(t: Timeline, i: number): number {
  return i === 0 ? t.wpStart : t.balls[i - 1].wpA;
}

function kindOf(b: Ball): MomentKind {
  if (b.wicket) return "wicket";
  if (b.review) return "review";
  if (b.six) return "six";
  if (crossedFifty(b)) return "milestone";
  if (b.four) return "four";
  return "swing";
}

function crossedFifty(b: Ball): boolean {
  const before = b.striker.runs - b.batterRuns;
  return Math.floor(b.striker.runs / 50) > Math.floor(before / 50) && b.striker.runs >= 50;
}

export function scoreBall(t: Timeline, i: number): number {
  const b = t.balls[i];
  const before = wpBeforeBall(t, i);
  const delta = Math.abs(b.wpA - before) * 100;
  const closeness = 1 - Math.abs(before - 0.5) * 2; // 1 = coin toss, 0 = decided
  const lever = 0.35 + 0.65 * closeness;
  let bonus = 0;
  if (b.wicket) bonus += 4 + (b.wicket.playerOut === b.striker.name && b.striker.runs >= 30 ? 2 : 0);
  if (b.review) bonus += 3;
  if (b.six) bonus += 2;
  else if (b.four) bonus += 1;
  if (crossedFifty(b)) bonus += 4;
  return delta + bonus * lever;
}

export function detectMoments(t: Timeline): Moment[] {
  const moments: Moment[] = [];
  const add = (kind: MomentKind, at: number, importance: number, span?: [number, number]) => {
    const inning = at < 0 ? 1 : t.balls[at].inning;
    const wpBefore = at < 0 ? t.wpStart : span ? wpBeforeBall(t, span[0]) : wpBeforeBall(t, at);
    const wpAfter = at < 0 ? t.wpStart : t.balls[at].wpA;
    moments.push({ id: `${kind}-${at}`, kind, at, inning, importance: Math.round(importance * 10) / 10, wpBefore, wpAfter, span });
  };

  // structural moments
  add("start", -1, 0);
  const lastOfOver = new Map<string, number>(); // "inning:over" -> last ball index
  t.balls.forEach((b) => lastOfOver.set(`${b.inning}:${b.over}`, b.i));
  for (const inning of [1, 2] as const) {
    const pp = lastOfOver.get(`${inning}:5`);
    if (pp !== undefined) add("powerplay_end", pp, 0);
    const death = lastOfOver.get(`${inning}:14`);
    if (death !== undefined) add("death_overs", death, 0);
  }
  const lastFirst = t.balls.findLastIndex((b) => b.inning === 1);
  add("innings_break", lastFirst, 0);
  const beforeFinal = lastOfOver.get("2:18");
  if (beforeFinal !== undefined && beforeFinal < t.balls.length - 1) add("final_over", beforeFinal, 0);
  add("result", t.balls.length - 1, 0);

  // big overs: an over that moved the match a lot in total
  const overs = new Map<string, number[]>();
  t.balls.forEach((b) => {
    const key = `${b.inning}:${b.over}`;
    overs.set(key, [...(overs.get(key) ?? []), b.i]);
  });
  const bigOvers: Moment[] = [];
  for (const idx of overs.values()) {
    const from = idx[0];
    const to = idx[idx.length - 1];
    const net = Math.abs(t.balls[to].wpA - wpBeforeBall(t, from)) * 100;
    const runs = idx.reduce((s, i) => s + t.balls[i].runs, 0);
    if (net >= 10 || (runs >= 18 && net >= 6)) {
      bigOvers.push({ id: `big_over-${to}`, kind: "big_over", at: to, inning: t.balls[to].inning, importance: net, wpBefore: wpBeforeBall(t, from), wpAfter: t.balls[to].wpA, span: [from, to] });
    }
  }

  // ball moments, per innings
  for (const inning of [1, 2] as const) {
    const innBigOvers = bigOvers.filter((m) => m.inning === inning);
    const inBigOver = (i: number) => innBigOvers.find((m) => m.span && i >= m.span[0] && i <= m.span[1]);
    const candidates = t.balls
      .filter((b) => b.inning === inning)
      .map((b) => ({ b, score: scoreBall(t, b.i) }))
      .filter((c) => c.score >= MIN_SCORE)
      .sort((x, y) => y.score - x.score);

    const chosen: { i: number; score: number }[] = [];
    const boundaryCards = new Map<string, number>(); // batter -> boundary cards so far
    const bigOverPicks = new Map<string, number>(); // big over id -> ball cards inside it
    // fifties are always told: they are the stories people remember
    for (const c of candidates) if (crossedFifty(c.b)) chosen.push({ i: c.b.i, score: c.score });

    for (const c of candidates) {
      if (chosen.length >= PER_INNINGS[inning]) break;
      if (chosen.some((o) => o.i === c.b.i)) continue;
      const clash = chosen.some((o) => Math.abs(o.i - c.b.i) < MIN_GAP && !(o.score >= HUGE && c.score >= HUGE));
      if (clash) continue;
      const isEvent = Boolean(c.b.wicket || c.b.review);
      // don't repeat the same batter's boundaries card after card
      if (!isEvent && (c.b.six || c.b.four)) {
        const n = boundaryCards.get(c.b.batter) ?? 0;
        if (n >= 2 && c.score < 12) continue;
        boundaryCards.set(c.b.batter, n + 1);
      }
      // a big over gets one summary card; inside it keep only its biggest ball and any wickets
      const bo = inBigOver(c.b.i);
      if (bo && !isEvent) {
        const n = bigOverPicks.get(bo.id) ?? 0;
        if (n >= 1) continue;
        bigOverPicks.set(bo.id, n + 1);
      }
      chosen.push({ i: c.b.i, score: c.score });
    }
    for (const c of chosen) add(kindOf(t.balls[c.i]), c.i, c.score);
    // keep big overs that are not already told by a ball moment at their end
    for (const bo of innBigOvers) {
      if (!chosen.some((c) => c.i === bo.at)) moments.push({ ...bo, importance: Math.round(bo.importance * 10) / 10 });
    }
  }

  // feed order: by position; structural markers after the ball they follow
  return moments.sort((a, b) => a.at - b.at || Number(STRUCTURAL.has(a.kind)) - Number(STRUCTURAL.has(b.kind)));
}

export function detectChapters(t: Timeline): Chapter[] {
  const chapters: Chapter[] = [{ id: "start", inning: 1, at: -1 }];
  // the first innings: after the powerplay, and its last 5 overs
  const afterPowerplay = t.balls.findIndex((b) => b.inning === 1 && b.over === 6);
  const last5First = t.balls.findIndex((b) => b.inning === 1 && b.over === 15);
  if (afterPowerplay > 0) chapters.push({ id: "powerplay", inning: 1, at: afterPowerplay - 1 });
  if (last5First > 0) chapters.push({ id: "last5_first", inning: 1, at: last5First - 1 });
  const firstChase = t.balls.findIndex((b) => b.inning === 2);
  if (firstChase > 0) chapters.push({ id: "chase", inning: 2, at: firstChase - 1 });

  // the turn: the over in the chase that moved the win chance most
  let best = { at: -1, net: 0 };
  const byOver = new Map<number, Ball[]>();
  t.balls.filter((b) => b.inning === 2).forEach((b) => byOver.set(b.over, [...(byOver.get(b.over) ?? []), b]));
  for (const balls of byOver.values()) {
    const from = balls[0].i;
    const net = Math.abs(balls[balls.length - 1].wpA - wpBeforeBall(t, from)) * 100;
    if (net > best.net) best = { at: from - 1, net };
  }
  const last5 = t.balls.findIndex((b) => b.inning === 2 && b.over === 15);
  const finalOver = t.balls.findIndex((b) => b.inning === 2 && b.over === 19);
  if (last5 > 0) chapters.push({ id: "last5", inning: 2, at: last5 - 1 });
  if (finalOver > 0) chapters.push({ id: "final_over", inning: 2, at: finalOver - 1 });
  // "the turn" only if it is its own place in the match, not next to another chapter
  if (best.at > firstChase && chapters.every((c) => Math.abs(c.at - best.at) > 6)) chapters.push({ id: "turn", inning: 2, at: best.at });
  return chapters.sort((a, b) => a.at - b.at);
}
