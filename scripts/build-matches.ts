// Builds the app's match files from Cricsheet data.
//
// Usage: npx tsx scripts/build-matches.ts <cricsheet_tournament_dir>
//   e.g. npx tsx scripts/build-matches.ts pipeline/data/raw/t20s_male
//
// For each demo match it writes src/data/matches/<id>.json with:
//   timeline  - every ball with match state and win chance (engine.ts)
//   moments   - the balls worth a card (moments.ts)
//   chapters  - seek points for "jump to the drama"
//   form      - each player's tournament numbers BEFORE this match, and each
//               team's record, computed from the other tournament matches
//   curated   - display names and hand-checked facts (data/curated/<id>.json)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { buildTimeline } from "../src/lib/cricket/engine";
import { detectChapters, detectMoments } from "../src/lib/cricket/moments";
import type { CsMatch } from "../src/lib/cricket/types";

const DEMO_MATCHES = ["1415755", "1415719"];
const root = path.resolve(import.meta.dirname, "..");

interface PlayerForm {
  matches: number;
  runs: number;
  ballsFaced: number;
  outs: number;
  highScore: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
}

function inningsTotal(inn: CsMatch["innings"][number]) {
  let runs = 0;
  let wickets = 0;
  let legal = 0;
  for (const o of inn.overs) {
    for (const d of o.deliveries) {
      runs += d.runs.total;
      if (!d.extras?.wides && !d.extras?.noballs) legal += 1;
      wickets += (d.wickets ?? []).filter((w) => !["retired hurt", "retired not out"].includes(w.kind)).length;
    }
  }
  return { runs, wickets, legal };
}

function tournamentForm(dir: string, match: CsMatch) {
  const event = match.info.event?.name;
  const date = match.info.dates[0];
  const season = date.slice(0, 4);
  const squad = new Set(Object.values(match.info.players).flat());
  const players: Record<string, PlayerForm> = {};
  const teams: Record<string, { played: number; won: number; lost: number; noResult: number; superOvers: number }> = {};
  for (const team of match.info.teams) teams[team] = { played: 0, won: 0, lost: 0, noResult: 0, superOvers: 0 };
  const venueHistory: { date: string; innings: string[]; result: string }[] = [];

  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const m = JSON.parse(readFileSync(path.join(dir, file), "utf8")) as CsMatch;
    if (m.info.event?.name !== event || !m.info.dates[0].startsWith(season) || m.info.dates[0] >= date) continue;
    if (m.info.venue === match.info.venue) {
      const { winner, eliminator, by } = m.info.outcome;
      venueHistory.push({
        date: m.info.dates[0],
        innings: m.innings.filter((i) => !i.super_over).map((i) => {
          const t = inningsTotal(i);
          return `${i.team} ${t.runs}/${t.wickets} (${Math.floor(t.legal / 6)}.${t.legal % 6} overs)`;
        }),
        result: winner
          ? `${winner} won by ${by?.runs ? `${by.runs} runs` : `${by?.wickets} wickets`}`
          : eliminator
            ? `tie, ${eliminator} won the super over`
            : "no result",
      });
    }
    for (const team of m.info.teams) {
      if (!teams[team]) continue;
      const { winner, eliminator } = m.info.outcome;
      const decidedBy = winner ?? eliminator; // a tie decided by a super over
      teams[team].played += 1;
      if (eliminator) teams[team].superOvers += 1;
      if (decidedBy === team) teams[team].won += 1;
      else if (decidedBy) teams[team].lost += 1;
      else teams[team].noResult += 1;
    }
    const inMatch = new Set(Object.values(m.info.players).flat().filter((p) => squad.has(p)));
    for (const p of inMatch) {
      players[p] ??= { matches: 0, runs: 0, ballsFaced: 0, outs: 0, highScore: 0, wickets: 0, ballsBowled: 0, runsConceded: 0 };
      players[p].matches += 1;
    }
    for (const inn of m.innings.filter((i) => !i.super_over)) {
      const scores: Record<string, number> = {};
      for (const o of inn.overs) {
        for (const d of o.deliveries) {
          const e = d.extras ?? {};
          if (players[d.batter]) {
            players[d.batter].runs += d.runs.batter;
            if (!e.wides) players[d.batter].ballsFaced += 1;
            scores[d.batter] = (scores[d.batter] ?? 0) + d.runs.batter;
          }
          if (players[d.bowler]) {
            if (!e.wides && !e.noballs) players[d.bowler].ballsBowled += 1;
            players[d.bowler].runsConceded += d.runs.total - (e.byes ?? 0) - (e.legbyes ?? 0) - (e.penalty ?? 0);
          }
          for (const w of d.wickets ?? []) {
            if (["retired hurt", "retired not out"].includes(w.kind)) continue;
            if (players[w.player_out]) players[w.player_out].outs += 1;
            if (players[d.bowler] && !["run out", "retired out", "obstructing the field"].includes(w.kind)) players[d.bowler].wickets += 1;
          }
        }
      }
      for (const [p, s] of Object.entries(scores)) players[p].highScore = Math.max(players[p].highScore, s);
    }
  }
  venueHistory.sort((a, b) => a.date.localeCompare(b.date));
  return { event, season, before: date, teams, players, venueHistory };
}

function main() {
  const tournamentDir = process.argv[2];
  if (!tournamentDir || !existsSync(tournamentDir)) throw new Error("pass the Cricsheet folder with the tournament's matches");
  const pars = JSON.parse(readFileSync(path.join(root, "pipeline/out/demo_pars.json"), "utf8")) as Record<string, number>;
  const people = JSON.parse(readFileSync(path.join(root, "data/curated/players.json"), "utf8"));
  mkdirSync(path.join(root, "src/data/matches"), { recursive: true });

  for (const id of DEMO_MATCHES) {
    const cs = JSON.parse(readFileSync(path.join(root, "data/cricsheet", `${id}.json`), "utf8")) as CsMatch;
    const timeline = buildTimeline(cs, id, pars[id]);
    const moments = detectMoments(timeline);
    const chapters = detectChapters(timeline);
    const form = tournamentForm(tournamentDir, cs);
    const curatedPath = path.join(root, "data/curated", `${id}.json`);
    const curated = JSON.parse(readFileSync(curatedPath, "utf8"));
    const squads = Object.fromEntries(
      timeline.teams.map((team) => [
        team,
        cs.info.players[team].map((p) => {
          const info = people.players[p];
          if (!info) throw new Error(`${id}: no display name for ${p} in data/curated/players.json`);
          return { id: p, ...info };
        }),
      ]),
    );
    const teamInfo = Object.fromEntries(timeline.teams.map((t) => [t, people.teams[t]]));
    writeFileSync(
      path.join(root, "src/data/matches", `${id}.json`),
      JSON.stringify({ timeline, moments, chapters, form, curated, squads, teamInfo }),
    );

    console.log(`\n=== ${id} ${timeline.teams.join(" vs ")} | par ${timeline.par} | target ${timeline.target} | start wpA ${timeline.wpStart}`);
    console.log(`balls ${timeline.balls.length}, moments ${moments.length}, chapters ${chapters.map((c) => `${c.id}@${c.at}`).join(" ")}`);
    for (const m of moments) {
      const b = m.at >= 0 ? timeline.balls[m.at] : undefined;
      const desc = b
        ? `${b.inning}:${b.label} ${b.bowler} to ${b.batter} ${b.runs}${b.wicket ? ` W(${b.wicket.kind} ${b.wicket.playerOut})` : ""}${b.review ? ` REVIEW(${b.review.by} ${b.review.successful ? "ok" : "fail"})` : ""} | ${b.score}/${b.wickets}${b.runsNeeded !== undefined ? ` need ${b.runsNeeded} off ${b.ballsLeft}` : ""}`
        : "pre-match";
      console.log(`${m.kind.padEnd(14)} ${String(m.importance).padStart(5)}  wpA ${(m.wpBefore * 100).toFixed(0).padStart(3)}% -> ${(m.wpAfter * 100).toFixed(0).padStart(3)}%  ${desc}`);
    }
    console.log("team records before match:", JSON.stringify(form.teams));
    console.log("venue history:", JSON.stringify(form.venueHistory));
  }
}

main();
