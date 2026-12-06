import type { Timeline } from "./types";
import type { Lang } from "@/lib/content/schema";
import { teamName, translator } from "@/lib/i18n/strings";

/** Only facts from the requested ball; safe for both the score strip and AI fallback. */
export function matchContext(timeline: Timeline, at: number, lang: Lang) {
  const t = translator(lang);
  const ball = at >= 0 ? timeline.balls[Math.min(Math.floor(at), timeline.balls.length - 1)] : undefined;
  const finished = at >= timeline.balls.length - 1;
  const batting = teamName(timeline.teams[ball?.inning === 2 ? 1 : 0], lang);
  const winner = teamName(timeline.result.winner, lang);
  const margin = timeline.result.margin.match(/(\d+)\s+(runs?|wickets?)/);
  const result = finished ? (margin ? t(margin[2].startsWith("run") ? "resultWinRuns" : "resultWinWickets", { team: winner, n: margin[1] }) : `${winner} — ${timeline.result.margin}`) : "";
  const score = ball ? t("scorePlain", { runs: ball.score, out: ball.wickets, left: Math.max(0, 10 - ball.wickets) }) : "";
  // plain words, not "15.4": "15 overs and 4 balls played", or "15 overs played" at the end of an over
  const overs = !ball ? "" : ball.legalBalls % 6 ? t("ballsPlayed", { overs: Math.floor(ball.legalBalls / 6), balls: ball.legalBalls % 6 }) : t("oversPlayed", { overs: ball.legalBalls / 6 });
  const inningsOver = ball?.inning === 1 && timeline.balls[ball.i + 1]?.inning === 2;
  const situation = result || (ball?.inning === 2 ? t("need", { team: batting, runs: Math.max(0, ball.runsNeeded ?? 0), balls: ball.ballsLeft }) : inningsOver ? `${t("inningsBreak")}. ${t("target", { n: timeline.target })}` : ball ? t("batting", { team: batting }) : t("beforeStart"));
  const wpA = ball?.wpA ?? timeline.wpStart;
  const leader = wpA >= 0.5 ? 0 : 1;
  const chance = `${t("estimatedChance", { team: teamName(timeline.teams[leader], lang) })}: ${Math.round((leader === 0 ? wpA : 1 - wpA) * 100)}%.`;
  return { ball, finished, batting, score, overs, situation, result, chance, summary: [situation, score, overs, chance].filter(Boolean).join(". ") };
}
