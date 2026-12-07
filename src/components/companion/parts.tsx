"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { oversText } from "@/lib/cricket/engine";
import { matchContext } from "@/lib/cricket/context";
import type { Timeline } from "@/lib/cricket/types";
import { teamName, type Translate } from "@/lib/i18n/strings";
import type { Lang, Level } from "@/lib/content/schema";
import { SPEEDS, type Speed } from "./useReplay";
import { Crest } from "@/components/Crest";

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
  close: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  ),
  send: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="currentColor">
      <path d="M3 20.5 21 12 3 3.5l2.5 8.5z" />
    </svg>
  ),
};

// -------------------------------------------------------------- replay bar
const ROUND = "glass grid size-11 shrink-0 place-items-center rounded-full text-plate hover:bg-white/20";
const PILL = "glass flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-plate hover:bg-white/20";

export function ReplayBar(props: {
  t: Translate;
  playing: boolean;
  onToggle: () => void;
  speed: Speed;
  onSpeed: (speed: Speed) => void;
  onChapters: () => void;
  onMenu: () => void;
  finished: boolean;
  /** The slider: where the replay is, out of how many balls, and the wickets told so far. */
  pos: number;
  total: number;
  wickets: number[];
  valueText: string;
  onSeek: (at: number) => void;
}) {
  const { t } = props;
  const pct = (at: number) => ((at + 1) / props.total) * 100;
  return (
    <div className="px-3 pt-[max(0.5rem,env(safe-area-inset-top))] text-sm">
      <div className="flex items-center gap-2">
        {/* the replay position is saved on every ball, so the start screen offers Resume */}
        <Link href="/" aria-label={t("home")} title={t("home")} className={ROUND}>
          {Icon.home}
        </Link>
        <button
          type="button"
          onClick={props.onToggle}
          data-replay-toggle
          disabled={props.finished}
          aria-label={props.playing ? t("pause") : t("play")}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-plate text-hot hover:brightness-95 disabled:opacity-40"
        >
          {props.playing ? Icon.pause : Icon.play}
        </button>
        <label className="glass flex h-11 min-w-0 flex-1 items-center gap-1 rounded-full px-3 text-plate">
          <span className="shrink-0 font-medium">{t("speedLabel")}:</span>
          <select value={props.speed} onChange={(e) => props.onSpeed(e.target.value as Speed)} className="min-w-0 flex-1 cursor-pointer bg-transparent text-plate outline-none focus-visible:outline-2 focus-visible:outline-marigold">
            {SPEEDS.map((speed) => <option key={speed} value={speed} className="bg-board text-plate">{t(`speed_${speed}`)}</option>)}
          </select>
        </label>
        <button type="button" onClick={props.onMenu} aria-label={t("menu")} className={`ml-auto ${ROUND}`}>
          {Icon.more}
        </button>
      </div>
      {/* scrub through the match; markers show only the wickets already played, never ahead */}
      <div className="mt-1.5 flex items-center gap-3">
        <div className="relative h-11 min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-[12px] top-1/2" aria-hidden>
            {props.wickets.map((at) => (
              <span key={at} className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-hot ring-2 ring-plate" style={{ left: `${pct(at)}%` }} />
            ))}
          </div>
          <input
            type="range"
            className="seek absolute inset-0 h-11 w-full"
            min={-1}
            max={props.total - 1}
            step={1}
            value={props.pos}
            onChange={(e) => props.onSeek(Number(e.target.value))}
            aria-label={t("progress")}
            aria-valuetext={props.valueText}
            style={{ "--fill": `${pct(props.pos)}%` } as React.CSSProperties}
          />
        </div>
        <button type="button" onClick={props.onChapters} className={PILL}>
          {Icon.skip}
          {t("jumpTo")}
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- score strip
/** The "Live" tag of a stadium board, small: this is a replay. */
function ReplayTag({ t }: { t: Translate }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white" title={t("replayOf")}>
      <span className="relative flex size-1.5" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-white/70 motion-reduce:hidden" />
        <span className="relative size-1.5 rounded-full bg-white" />
      </span>
      {t("replay")}
    </span>
  );
}

/** One team's end of the scoreboard: crest, name, and a short note under it. */
function TeamEnd({ flag, name, note, align }: { flag: string; name: string; note: React.ReactNode; align: "left" | "right" }) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 ${align === "left" ? "items-start text-left" : "items-end text-right"}`}>
      <Crest flag={flag} size="xs" />
      <p className="max-w-full truncate text-[13px] font-semibold leading-tight">{name}</p>
      <p className="text-xs leading-tight text-white/90">{note}</p>
    </div>
  );
}

export function ScoreStrip({ timeline, pos, lang, t, flags, level, onExplain }: { timeline: Timeline; pos: number; lang: Lang; t: Translate; flags: Record<string, string>; level: Level; onExplain: () => void }) {
  const [A, B] = timeline.teams;
  const b = pos >= 0 ? timeline.balls[pos] : undefined;
  if (!b) {
    return (
      <div className="px-4 pb-2 pt-2.5">
        <h2 className="sr-only">{t("currentState")}</h2>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <TeamEnd flag={flags[A]} name={teamName(A, lang)} note={t("batsFirst")} align="left" />
          <div className="flex flex-col items-center gap-0.5">
            <ReplayTag t={t} />
            <span className="caps font-display text-4xl font-semibold text-white/85" aria-hidden>
              vs
            </span>
          </div>
          <TeamEnd flag={flags[B]} name={teamName(B, lang)} note={t("chases")} align="right" />
        </div>
        <p className="mt-1 text-center text-sm text-white/90">{t("beforeStart")}</p>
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
      <section aria-labelledby="score-heading" className="px-4 pt-2">
        <h2 id="score-heading" className="sr-only">{t("currentState")}</h2>
        <div className="flex items-start gap-3">
          <Crest flag={flags[batting]} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug">{lead}</p>
            <p className="mt-0.5 text-sm leading-snug text-white/90">{context.score}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 text-sm text-white/90">
          <ReplayTag t={t} />
          <span>{context.overs}</span>
          <button type="button" onClick={onExplain} className="min-h-10 font-medium text-white underline underline-offset-4">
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
  const first = timeline.innings[0];
  const chip = <span className="rounded-full bg-pitch/40 px-1.5 py-px text-[11px] font-semibold">{t("battingNow")}</span>;
  return (
    <div className="px-4 pb-1.5 pt-2">
      <h2 className="sr-only">{t("currentState")}</h2>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <TeamEnd flag={flags[A]} name={teamName(A, lang)} note={b.inning === 1 ? chip : `${first.score}/${first.wickets}`} align="left" />
        <div className="flex flex-col items-center">
          <ReplayTag t={t} />
          {/* who the score belongs to, said for screen readers (a label isn't allowed on a plain paragraph) */}
          <p className="font-display text-[42px] font-semibold leading-none tracking-tight">
            <span className="sr-only">{teamName(batting, lang)} </span>
            <span>
              {b.score}
              <span className="text-white/70">/</span>
              {b.wickets}
            </span>
          </p>
          <p className="text-xs text-white/90">{t("overs", { o: oversText(b.legalBalls) })}</p>
        </div>
        <TeamEnd flag={flags[B]} name={teamName(B, lang)} note={b.inning === 2 ? chip : t("yetToBat")} align="right" />
      </div>
      {situation && <p className="mt-1 text-center text-sm font-medium leading-snug">{situation}</p>}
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
  const yours = teamName(props.yourTeam, props.lang);
  const theirs = teamName(props.theirTeam, props.lang);

  return (
    <section aria-labelledby="chance-heading" className="border-t border-white/15 px-4 pb-1 pt-1.5">
      {/* screen-reader headings: title, score, chance, then the cards */}
      <h2 id="chance-heading" className="sr-only">{t("chanceOfWinning")}</h2>
      {/* like the odds row of a match card: your team, the label, their team */}
      <div className="flex items-end justify-between gap-2 text-xs leading-tight text-white/90">
        <span className="min-w-0">{t("supporting", { team: yours })}</span>
        <span className="shrink-0">{t("chanceOfWinning")}</span>
        <span className="min-w-0 text-right">{theirs}</span>
      </div>
      <div className="mt-0.5 flex items-center gap-3">
        <span className="font-display text-2xl font-semibold leading-none">{you}%</span>
        <div
          key={jolt}
          className={`relative h-4 flex-1 ${jolt ? "jolt" : ""}`}
          role="meter"
          aria-label={t("estimatedChance", { team: yours })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={you}
          aria-valuetext={`${yours} ${you}%, ${theirs} ${100 - you}%`}
        >
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/25" />
          <div className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-plate transition-[width] duration-700 ease-tug motion-reduce:transition-none" style={{ width: `${you}%` }} />
          <div className="absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-white/50" aria-hidden />
          <div
            className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-marigold shadow-[0_0_0_3px_var(--color-plate)] transition-[left] duration-700 ease-tug motion-reduce:transition-none"
            style={{ left: `${you}%` }}
            aria-hidden
          />
        </div>
        <span className="font-display text-2xl font-semibold leading-none">{100 - you}%</span>
      </div>
      {/* the mood, and the trend behind a toggle that takes the full width once open */}
      {/* one line: the mood, "watch now", and a small chart toggle (its name is there for screen readers) */}
      <div className="mt-1 flex flex-wrap items-center gap-x-1.5">
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className={`shrink-0 rounded-full bg-pitch/60 px-2 py-0.5 text-xs font-semibold ${MOOD_COLOR[mood]}`}>{t(`mood_${mood}`)}</span>
          {props.watchNow && !props.finished && <span className="min-w-0 truncate rounded-full bg-pitch/60 px-2 py-0.5 text-xs font-semibold text-marigold" title={t("watchNow")}>{t("watchNow")}</span>}
        </span>
        {props.children && (
          <details className="group ml-auto shrink-0 open:ml-0 open:basis-full">
            <summary title={t("matchHistory")} className="flex min-h-9 min-w-9 cursor-pointer list-none items-center justify-end gap-0.5 text-sm font-medium text-white group-open:justify-start [&::-webkit-details-marker]:hidden">
              <span className="sr-only group-open:not-sr-only">{t("matchHistory")}</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-open:hidden">
                <path d="M3 17l5-6 4 3 5-7 4 4" />
              </svg>
              <span className="transition-transform group-open:rotate-180" aria-hidden>
                ▾
              </span>
            </summary>
            <p className="mb-2 text-sm leading-snug text-white/90">{t("chanceHint")}</p>
            {props.children}
          </details>
        )}
      </div>
    </section>
  );
}

// -------------------------------------------------------------------- dock
export function Dock(props: { t: Translate; missed: number; onKyaHua: () => void; onAsk: () => void }) {
  const { t } = props;
  return (
    <div className="flex gap-2 border-t border-white/10 bg-pitch px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:border-0 lg:bg-transparent">
      <button
        type="button"
        onClick={props.onKyaHua}
        className="relative flex min-h-12 flex-1 flex-col items-center justify-center rounded-full bg-plate py-1 text-hot hover:brightness-95 active:scale-[0.98]"
      >
        <span className="caps font-display text-[26px] font-semibold leading-none">{t("kyaHua")}</span>
        <span className="text-xs font-semibold leading-tight text-wine">{t("kyaHuaHint")}</span>
        {props.missed > 0 && (
          <span className="absolute -top-2 right-4 rounded-full bg-marigold px-2 py-px text-xs font-bold text-pitch">
            {t("missedCount", { n: props.missed > 9 ? "9+" : props.missed })}
          </span>
        )}
      </button>
      <button type="button" onClick={props.onAsk} className="glass flex min-h-12 items-center gap-2 rounded-full px-5 text-base text-plate hover:bg-white/20">
        {t("ask")}
      </button>
    </div>
  );
}
