"use client";

// The end of the match: the result first, then why it ended that way, then
// the whole match as one picture, then what to do next. Terms are offered as
// "terms from this match" (not claimed as learned) and each one opens.
import Link from "next/link";
import { useState } from "react";
import type { MomentCard, Profile } from "@/lib/content/schema";
import { matchContext } from "@/lib/cricket/context";
import type { Timeline } from "@/lib/cricket/types";
import type { Translate } from "@/lib/i18n/strings";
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
      <h3 className="font-display text-3xl text-chalk">{t("termsMatch")}</h3>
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
  flag: string;
  t: Translate;
  resultCard?: MomentCard;
  terms: MatchTerm[];
  onShare: () => void;
  otherHref: string | null;
}) {
  const { timeline, pos, profile, t, resultCard } = props;
  const context = matchContext(timeline, pos, profile.lang);
  const view = resultCard?.sides[profile.side];
  const yours = profile.side === "A" ? timeline.teams[0] : timeline.teams[1];
  return (
    <section aria-labelledby="result-heading" className="border-b border-line px-4 py-5">
      {/* marigold is "your moment": only when your team won */}
      <h2 id="result-heading" className={`font-display text-[44px] leading-[0.95] ${timeline.result.winner === yours ? "text-marigold" : "text-plate"}`}>
        <span aria-hidden>{props.flag} </span>
        {context.result}
      </h2>
      {resultCard && <p className="mt-2 text-lg leading-snug text-plate">{resultCard.why}</p>}
      {view && <p className="mt-2 font-semibold text-chalk">{view.feel}</p>}

      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={props.onShare} className="min-h-11 rounded-full bg-marigold px-5 font-semibold text-pitch">
          {t("share")}
        </button>
        {props.otherHref && (
          <Link href={props.otherHref} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-plate hover:bg-board">
            {t("watchOther")}
          </Link>
        )}
      </div>

      <h3 className="mt-6 font-display text-3xl text-chalk">{t("storyTitle")}</h3>
      <p className="text-sm text-chalk">{t("storyHint")}</p>
      <div className="mt-3">
        <StoryLine timeline={timeline} pos={pos} side={profile.side} height={110} label={t("storyAria")} axis={[t("storyStart"), t("inningsBreak"), t("storyEnd")]} />
      </div>

      <Terms terms={props.terms} t={t} />
    </section>
  );
}
