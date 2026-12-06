// Plain English cards built from the match data with no AI. Used only when a
// generated card is missing (for example, before generation has run), so the
// app always works. Generated cards replace these entirely.
import { ballOutcome, keepersOf } from "@/lib/ai/facts";
import type { Moment } from "@/lib/cricket/moments";
import { namesFor, type MatchBundle } from "@/lib/match/bundle";
import type { Briefing, MomentCard, Mood, SideView } from "./schema";

const pct = (p: number) => Math.round(p * 100);

function moodFor(gain: number, wp: number): Mood {
  if (wp >= 0.999) return "celebrate";
  if (wp <= 0.001) return "gutted";
  if (gain >= 0.07) return wp > 0.5 ? "celebrate" : "hopeful";
  if (gain <= -0.07) return wp < 0.5 ? "worried" : "tense";
  return wp > 0.65 ? "calm" : wp < 0.35 ? "worried" : "tense";
}

function side(gain: number, wp: number, team: string): SideView {
  const mood = moodFor(gain, wp);
  const feel: Record<Mood, string> = {
    celebrate: `Great moment for ${team}. Enjoy it!`,
    hopeful: `That helps ${team}. Stay hopeful.`,
    tense: `Tense for ${team}. Keep watching.`,
    worried: `Not good for ${team}. Look up, this matters.`,
    gutted: `Tough to take for ${team}.`,
    calm: `${team} are in control. Breathe.`,
  };
  const say: Record<Mood, string> = {
    celebrate: "Yes! That's the one we needed!",
    hopeful: "We're still in this, come on!",
    tense: "I can't look... tell me what happens!",
    worried: "Okay, this is getting nervous now.",
    gutted: "Well played to them, honestly.",
    calm: "Nice and steady, just like that.",
  };
  return { mood, feel: feel[mood], say: say[mood] };
}

export function fallbackCard(m: MatchBundle, mo: Moment): MomentCard {
  const t = m.timeline;
  const n = namesFor(m);
  const [A, B] = t.teams;
  const b = mo.at >= 0 ? t.balls[mo.at] : undefined;
  const gainA = mo.wpAfter - mo.wpBefore;
  const swing = Math.abs(pct(mo.wpAfter) - pct(mo.wpBefore));
  const leader = mo.wpAfter >= 0.5 ? A : B;
  const why =
    swing >= 2
      ? `The chance of winning moved ${swing} points towards ${gainA > 0 ? A : B}: now ${A} ${pct(mo.wpAfter)}%, ${B} ${100 - pct(mo.wpAfter)}%.`
      : `${leader} are slightly ahead: ${A} ${pct(mo.wpAfter)}%, ${B} ${100 - pct(mo.wpAfter)}%.`;

  let headline = "";
  let what = "";
  switch (mo.kind) {
    case "start":
      headline = `${A} vs ${B} is about to start`;
      what = `${A} bat first, then ${B} chase.`;
      break;
    case "wicket":
      headline = `${n.short(b!.wicket!.playerOut)} is out!`;
      what = ballOutcome(b!, n, keepersOf(m)).replace(/^WICKET: /, "");
      break;
    case "six":
      headline = `Six from ${n.short(b!.batter)}!`;
      what = `${n.full(b!.batter)} hits ${n.full(b!.bowler)} out of the ground for six runs.`;
      break;
    case "four":
      headline = `Four for ${n.short(b!.batter)}`;
      what = `${n.full(b!.batter)} hits the ball to the boundary for four runs.`;
      break;
    case "milestone":
      headline = `Fifty for ${n.short(b!.batter)}`;
      what = `${n.full(b!.batter)} reaches ${Math.floor(b!.striker.runs / 50) * 50} runs.`;
      break;
    case "review":
      headline = "Umpire decision reviewed";
      what = ballOutcome(b!, n, keepersOf(m));
      break;
    case "big_over": {
      const [from, to] = mo.span!;
      const balls = t.balls.slice(from, to + 1);
      const runs = balls.reduce((s, x) => s + x.runs, 0);
      const wkts = balls.filter((x) => x.wicket).length;
      headline = `Over ${b!.over + 1} changed the match`;
      what = `${n.full(b!.bowler)}'s over: ${runs} runs${wkts ? `, ${wkts} wicket${wkts > 1 ? "s" : ""}` : ""}.`;
      break;
    }
    case "powerplay_end":
      headline = "Powerplay over";
      what = "The first 6 overs, when batting is easiest, are done.";
      break;
    case "death_overs":
      headline = "Last 5 overs";
      what = "The final, most dramatic part of the innings starts now.";
      break;
    case "final_over":
      headline = "Final over!";
      what = `${B} need ${b!.runsNeeded} from the last ${b!.ballsLeft} balls.`;
      break;
    case "innings_break":
      headline = `${B} need ${t.target} to win`;
      what = `${A} finished on ${b!.score}/${b!.wickets}.`;
      break;
    case "result":
      headline = `${t.result.winner} win!`;
      what = `${t.result.winner} won by ${t.result.margin}.`;
      break;
    default:
      headline = "Big moment";
      what = `${n.full(b!.bowler)} to ${n.full(b!.batter)}: ${ballOutcome(b!, n, keepersOf(m))}.`;
  }
  return {
    headline,
    what,
    why,
    sides: { A: side(gainA, mo.wpAfter, A), B: side(-gainA, 1 - mo.wpAfter, B) },
    terms: [],
  };
}

export function fallbackBriefing(m: MatchBundle): Briefing {
  const t = m.timeline;
  const [A, B] = t.teams;
  const pick = (team: string) => m.squads[team].slice(0, 2);
  return {
    hook: `${A} vs ${B}: ${m.curated.title}`,
    stakes: m.curated.facts.slice(0, 2).join(" "),
    teamPitch: { A: `Back ${A}: they bat first and set the target.`, B: `Back ${B}: they chase it down.` },
    howToWatch:
      "Each team bats once, for up to 20 overs (120 balls). The first team sets a score; the second team tries to beat it before their overs or wickets run out.",
    cast: [...pick(A), ...pick(B)].map((p) => ({
      player: p.id,
      tagline: p.role,
      story: `${p.name} plays for ${m.squads[A].includes(p) ? A : B}.`,
      watchFor: "Watch what happens when they're involved.",
    })),
  };
}
