"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { oversText } from "@/lib/cricket/engine";
import { matchContext } from "@/lib/cricket/context";
import type { Timeline } from "@/lib/cricket/types";
import { teamName, type Translate } from "@/lib/i18n/strings";
import type { Lang, Level } from "@/lib/content/schema";
import type { Speed } from "./useReplay";

// ------------------------------------------------------------------ icons
export const Icon = {
  home: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">
      <path d="M7 4.5v15l13-7.5z" />
    </svg>
  ),
  pause: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">
      <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
    </svg>
  ),
  share: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  ),
  skip: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">
      <path d="M4 5v14l9-7zM13 5v14l9-7z" />
    </svg>
  ),
  more: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  ),
  send: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">
      <path d="M3 20.5 21 12 3 3.5l2.5 8.5z" />
    </svg>
  ),
};

// -------------------------------------------------------------- replay bar
export function ReplayBar(props: {
  t: Translate;
  playing: boolean;
  onToggle: () => void;
  speed: Speed;
  onSpeed: () => void;
  onChapters: () => void;
  onMenu: () => void;
  finished: boolean;
}) {
  const { t } = props;
  return (
    <div className="flex items-center gap-1 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] text-sm">
      {/* the replay position is saved on every ball, so the start screen offers Resume */}
      <Link href="/" aria-label={t("home")} title={t("home")} className="grid size-10 shrink-0 place-items-center rounded-full text-chalk hover:bg-board hover:text-plate">
        {Icon.home}
      </Link>
      <span className="mr-1 rounded-sm bg-board px-2 py-0.5 text-chalk" title={t("replayOf")}>
        {t("replay")}
      </span>
      <button
        type="button"
        onClick={props.onToggle}
        data-replay-toggle
        disabled={props.finished}
        aria-label={props.playing ? t("pause") : t("play")}
        className="grid size-10 place-items-center rounded-full text-plate hover:bg-board disabled:opacity-40"
      >
        {props.playing ? Icon.pause : Icon.play}
      </button>
      <button type="button" onClick={props.onSpeed} className="h-10 rounded-full px-3 text-chalk hover:bg-board hover:text-plate">
        {t(`speed_${props.speed}`)}
      </button>
      <button type="button" onClick={props.onChapters} className="flex h-10 items-center gap-1.5 rounded-full px-3 text-chalk hover:bg-board hover:text-plate">
        {Icon.skip}
        {t("jumpTo")}
      </button>
      <button type="button" onClick={props.onMenu} aria-label={t("menu")} className="ml-auto grid size-10 place-items-center rounded-full text-chalk hover:bg-board hover:text-plate">
        {Icon.more}
      </button>
    </div>
  );
}

// ------------------------------------------------------------- score strip
export function ScoreStrip({ timeline, pos, lang, t, flags, level, onExplain }: { timeline: Timeline; pos: number; lang: Lang; t: Translate; flags: Record<string, string>; level: Level; onExplain: () => void }) {
  const [A, B] = timeline.teams;
  const b = pos >= 0 ? timeline.balls[pos] : undefined;
  if (!b) {
    return (
      <div className="px-4 pb-1 pt-2">
        <h2 className="sr-only">{t("currentState")}</h2>
        <p className="font-display text-3xl">
          {flags[A]} {teamName(A, lang)} <span className="text-dim">–</span> {teamName(B, lang)} {flags[B]}
        </p>
        <p className="text-chalk">{t("beforeStart")}</p>
      </div>
    );
  }
  const batting = b.inning === 1 ? A : B;
  if (level === "new") {
    const context = matchContext(timeline, pos, lang);
    // at full time the recap below leads with the result, so here: whose innings, and the final score
    const lead = context.finished
      ? context.batting
      : b.inning === 2
        ? // say what the target means: beat the first innings' total
          t("needToBeat", { team: context.batting, runs: Math.max(0, b.runsNeeded ?? 0), balls: b.ballsLeft, other: teamName(A, lang), score: timeline.innings[0].score })
        : context.situation;
    return (
      <section aria-labelledby="score-heading" className="px-4 pb-1 pt-2">
        <h2 id="score-heading" className="sr-only">{t("currentState")}</h2>
        <p className="text-lg font-semibold leading-snug">{lead}</p>
        <p className="mt-1 text-sm text-chalk">{context.score}</p>
        <div className="flex flex-wrap items-center gap-x-4 text-sm text-chalk">
          <span>{context.overs}</span>
          <button type="button" onClick={onExplain} className="min-h-11 underline underline-offset-4 hover:text-plate">
            {t("scoreDetails")}
          </button>
        </div>
      </section>
    );
  }
  const inningsOver = b.inning === 1 && (b.wickets >= 10 || b.ballsLeft === 0 || timeline.balls[pos + 1]?.inning === 2);
  const situation =
    b.inning === 2 && b.runsNeeded! > 0 && b.ballsLeft > 0
      ? t("need", { team: teamName(B, lang), runs: b.runsNeeded!, balls: b.ballsLeft })
      : inningsOver
        ? `${t("inningsBreak")}. ${t("target", { n: b.score + 1 })}`
        : b.inning === 1
          ? t("batting", { team: teamName(A, lang) })
          : "";
  return (
    <div className="px-4 pb-1.5 pt-1">
      <h2 className="sr-only">{t("currentState")}</h2>
      <div className="flex items-end gap-3">
        <span className="text-3xl leading-none" aria-hidden>
          {flags[batting]}
        </span>
        <p className="font-display text-[38px] leading-none" aria-label={`${teamName(batting, lang)} ${b.score}/${b.wickets}`}>
          <span className="plate px-1.5">{b.score}</span>
          <span className="px-1 text-dim">/</span>
          <span className="plate px-1.5">{b.wickets}</span>
        </p>
        <p className="pb-1 text-chalk">{t("overs", { o: oversText(b.legalBalls) })}</p>
        {b.inning === 2 && (
          <p className="ml-auto pb-1 text-right text-sm leading-tight text-dim">
            {flags[A]} {timeline.innings[0].score}/{timeline.innings[0].wickets}
          </p>
        )}
      </div>
      {situation && <p className="mt-1 text-base font-medium leading-snug">{situation}</p>}
    </div>
  );
}

// ----------------------------------------------------------- tug of war
export type MoodKey = "safe" | "good" | "even" | "worried" | "miracle" | "won" | "lost";

export function moodKey(yourWp: number, finished: boolean): MoodKey {
  if (finished) return yourWp >= 0.5 ? "won" : "lost";
  if (yourWp >= 0.85) return "safe";
  if (yourWp >= 0.6) return "good";
  if (yourWp >= 0.4) return "even";
  if (yourWp >= 0.15) return "worried";
  return "miracle";
}

const MOOD_COLOR: Record<MoodKey, string> = {
  safe: "text-mint",
  good: "text-mint",
  even: "text-plate",
  worried: "text-warning",
  miracle: "text-warning",
  won: "text-marigold",
  lost: "text-chalk",
};

/**
 * Win chance as a tug-of-war: your team holds the left end. The ribbon moves
 * towards whoever is pulling ahead. A big swing makes the rope jolt.
 */
export function Rope(props: {
  yourTeam: string;
  theirTeam: string;
  yourWp: number;
  lang: Lang;
  t: Translate;
  flags: Record<string, string>;
  finished: boolean;
  watchNow: boolean;
  /** Shown under the rope: the story line of the match so far. */
  children?: React.ReactNode;
}) {
  const { yourWp, t } = props;
  const prev = useRef(yourWp);
  const [jolt, setJolt] = useState(0);
  useEffect(() => {
    if (Math.abs(yourWp - prev.current) >= 0.06) setJolt((j) => j + 1);
    prev.current = yourWp;
  }, [yourWp]);
  const you = Math.round(yourWp * 100);
  const mood = moodKey(yourWp, props.finished);
  // ribbon position, from the left edge: 0% = fully on your side
  const x = 50 - (yourWp - 0.5) * 92;

  return (
    <section aria-labelledby="chance-heading" className="border-y border-line bg-board/50 px-4 py-2.5">
      {/* screen-reader headings: title, score, chance, then the cards */}
      <h2 id="chance-heading" className="sr-only">{t("chanceOfWinning")}</h2>
      <p className="mb-1 text-sm text-chalk">{t("supporting", { team: teamName(props.yourTeam, props.lang) })}</p>
      <div className="flex items-center gap-2.5">
        <span className="shrink-0 text-sm font-semibold">
          {props.flags[props.yourTeam]} <span className="font-display text-2xl text-plate">{you}%</span>
        </span>
        <div
          key={jolt}
          className={`relative h-5 flex-1 ${jolt ? "jolt" : ""}`}
          role="meter"
          aria-label={t("estimatedChance", { team: teamName(props.yourTeam, props.lang) })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={you}
          aria-valuetext={`${teamName(props.yourTeam, props.lang)} ${you}%, ${teamName(props.theirTeam, props.lang)} ${100 - you}%`}
        >
          <div className="rope absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full" />
          <div className="absolute left-1/2 top-0 h-5 w-0.5 -translate-x-1/2 bg-dim" aria-hidden />
          <div
            className="absolute top-1/2 h-5 w-3 -translate-x-1/2 -translate-y-1/2 rounded-[2px] bg-marigold shadow-[0_0_0_2px_var(--color-pitch)] transition-[left] duration-700 ease-tug motion-reduce:transition-none"
            style={{ left: `${x}%` }}
            aria-hidden
          />
        </div>
        <span className="shrink-0 text-sm text-chalk">
          <span className="font-display text-2xl">{100 - you}%</span> {props.flags[props.theirTeam]}
        </span>
      </div>
      {props.children && <details className="mt-1">
        {/* name whoever is ahead, in words: the flags and two numbers alone don't say it */}
        <summary className="min-h-11 cursor-pointer py-3 text-sm text-chalk">
          {t("estimatedChance", { team: teamName(you >= 50 ? props.yourTeam : props.theirTeam, props.lang) })}: {Math.max(you, 100 - you)}%
        </summary>
        <p className="mb-3 text-sm leading-snug text-chalk">{t("chanceHint")}</p>
        {props.children}
      </details>}
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3">
        <span className={`text-base font-semibold ${MOOD_COLOR[mood]}`}>{t(`mood_${mood}`)}</span>
        {props.watchNow && !props.finished && <span className="text-sm font-medium text-marigold">{t("watchNow")}</span>}
      </p>
    </section>
  );
}

// -------------------------------------------------------------------- dock
export function Dock(props: { t: Translate; missed: number; onKyaHua: () => void; onAsk: () => void }) {
  const { t } = props;
  return (
    <div className="flex gap-2 border-t border-line bg-pitch px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      <button
        type="button"
        onClick={props.onKyaHua}
        className="relative flex flex-1 flex-col items-center justify-center rounded-full bg-marigold py-1.5 text-pitch hover:brightness-105 active:scale-[0.98]"
      >
        <span className="font-display text-[34px] leading-none">{t("kyaHua")}</span>
        <span className="text-sm font-semibold leading-tight">{t("kyaHuaHint")}</span>
        {props.missed > 0 && (
          <span className="absolute -top-2.5 right-4 rounded-full bg-vermilion px-2 py-0.5 text-sm font-bold text-pitch">
            {t("missedCount", { n: props.missed > 9 ? "9+" : props.missed })}
          </span>
        )}
      </button>
      <button type="button" onClick={props.onAsk} className="flex items-center gap-2 rounded-full border border-line px-5 text-lg text-plate hover:bg-board">
        {t("ask")}
      </button>
    </div>
  );
}
