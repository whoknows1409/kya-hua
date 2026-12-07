"use client";

// The end of the match: the result first, then why it ended that way, then
// the whole match as one picture, then what to do next. Terms are offered as
// "terms from this match" (not claimed as learned) and each one opens.
import Link from "next/link";
import { useState } from "react";
import type { MomentCard, Profile } from "@/lib/content/schema";
import { matchContext } from "@/lib/cricket/context";
import type { Timeline } from "@/lib/cricket/types";
import { teamName, type Translate } from "@/lib/i18n/strings";
import { Crest } from "@/components/Crest";
import { StoryLine } from "./StoryLine";

export interface MatchTerm {
  term: string;
  meaning: string;
}

function Terms({ terms, t }: { terms: MatchTerm[]; t: Translate }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!terms.length) return null;
  return (
    <section className="mt-6">
      <h3 className="caps font-display text-3xl font-semibold text-plate">{t("termsMatch")}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {terms.map((term, k) => (
          <li key={term.term}>
            <button
              type="button"
              aria-expanded={open === k}
              onClick={() => setOpen(open === k ? null : k)}
              className={`plate inline-flex min-h-11 items-center px-3 font-semibold ${open === k ? "ring-2 ring-marigold" : ""}`}
            >
              {term.term}
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <p className="mt-3 border-l-2 border-marigold pl-3 text-base text-plate">{terms[open].meaning}</p>}
    </section>
  );
}

export function Recap(props: {
  timeline: Timeline;
  pos: number;
  profile: Profile;
  flags: Record<string, string>;
  t: Translate;
  resultCard?: MomentCard;
  /** Set when the result card is the English fallback. */
  contentLang?: string;
  terms: MatchTerm[];
  onShare: () => void;
  otherHref: string | null;
}) {
  const { timeline, pos, profile, t, resultCard } = props;
  const context = matchContext(timeline, pos, profile.lang);
  const view = resultCard?.sides[profile.side];
  const [A, B] = timeline.teams;
  const winner = timeline.result.winner;
  const end = (team: string, k: 0 | 1, align: "left" | "right") => {
    const inn = timeline.innings[k];
    return (
      <div className={`flex min-w-0 flex-col gap-1.5 ${align === "left" ? "items-start text-left" : "items-end text-right"}`}>
        <Crest flag={props.flags[team] ?? ""} size="lg" />
        <p className="max-w-full truncate font-semibold leading-tight">{teamName(team, profile.lang)}</p>
        <p className="font-display text-4xl font-semibold leading-none">
          {inn.score}/{inn.wickets}
        </p>
        {team === winner && <span className="rounded-full bg-marigold px-2 py-0.5 text-xs font-bold text-pitch">{t("winnerChip")}</span>}
      </div>
    );
  };
  return (
    <section aria-labelledby="result-heading" className="px-3 pb-2 pt-3">
      {/* the big result card: both teams, both totals, then the result in words */}
      <div className="card-score rounded-[28px] p-5">
        <p className="mx-auto w-fit rounded-full bg-pitch/40 px-3 py-0.5 text-sm font-medium">{t("fullTime")}</p>
        {/* the result first, then the two totals behind it */}
        <h2 id="result-heading" className="caps mt-3 text-center font-display text-[40px] font-semibold leading-[0.9]">
          {context.result}
        </h2>
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-start gap-2">
          {end(A, 0, "left")}
          <span className="caps self-center font-display text-3xl font-semibold text-white/80" aria-hidden>
            vs
          </span>
          {end(B, 1, "right")}
        </div>
        {resultCard && <p lang={props.contentLang} className="mt-3 text-lg leading-snug text-white/90">{resultCard.why}</p>}
        {view && <p lang={props.contentLang} className="mt-3 rounded-2xl bg-pitch/45 px-3 py-2 font-semibold text-plate">{view.feel}</p>}

        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={props.onShare} className="min-h-11 rounded-full bg-plate px-5 font-semibold text-hot hover:brightness-95">
            {t("share")}
          </button>
          {props.otherHref && (
            <Link href={props.otherHref} className="glass inline-flex min-h-11 items-center rounded-full px-5 text-plate hover:bg-white/20">
              {t("watchOther")}
            </Link>
          )}
        </div>
      </div>

      <div className="px-2">
        <h3 className="caps mt-6 font-display text-3xl font-semibold text-plate">{t("storyTitle")}</h3>
        <p className="text-sm text-chalk">{t("storyHint")}</p>
        <div className="mt-3">
          <StoryLine timeline={timeline} pos={pos} side={profile.side} height={110} label={t("storyAria")} axis={[t("storyStart"), t("inningsBreak"), t("storyEnd")]} />
        </div>

        <Terms terms={props.terms} t={t} />
      </div>
    </section>
  );
}
