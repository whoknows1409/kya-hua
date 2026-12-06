"use client";

import type { Chapter } from "@/lib/cricket/moments";
import { chapterLabel } from "./sheets";
import type { Briefing as BriefingT, Profile } from "@/lib/content/schema";
import { teamName, type Translate } from "@/lib/i18n/strings";
import type { MatchBundle } from "@/lib/match/bundle";

export function Briefing(props: {
  briefing: BriefingT;
  bundle: MatchBundle;
  profile: Profile;
  title: string;
  t: Translate;
  chapters: Chapter[];
  onStart: () => void;
  onJump: (at: number) => void;
}) {
  const { briefing, bundle, profile, t } = props;
  const [A, B] = bundle.timeline.teams;
  const players = new Map(Object.entries(bundle.squads).flatMap(([team, ps]) => ps.map((p) => [p.id, { ...p, team }] as const)));
  const yours = profile.side === "A" ? A : B;

  return (
    <div className="scroll-quiet h-full overflow-y-auto pb-32">
      <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <p className="text-chalk">{props.title}</p>
        <h1 className="mt-2 font-display text-[44px] leading-[0.95]">{briefing.hook}</h1>
        <p className="mt-4 text-lg leading-snug text-plate">{briefing.stakes}</p>
        <p className="mt-4 border-l-4 border-marigold pl-3 text-lg font-medium leading-snug">
          {bundle.teamInfo[yours].flag} {briefing.teamPitch[profile.side]}
        </p>
      </div>

      <section className="mt-8 px-5">
        <h2 className="font-display text-3xl text-chalk">{t("briefingCast")}</h2>
        <ul className="mt-2">
          {briefing.cast.map((c) => {
            const p = players.get(c.player);
            if (!p) return null;
            return (
              <li key={c.player} className="border-t border-line py-4">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-[32px]">{p.name}</span>
                  <span className="shrink-0 text-sm text-dim">
                    {bundle.teamInfo[p.team].flag} {teamName(p.team, profile.lang)}
                  </span>
                </p>
                <p className="font-semibold text-marigold">{c.tagline}</p>
                <p className="mt-1 leading-snug text-plate">{c.story}</p>
                <p className="mt-1 text-sm leading-snug text-chalk">
                  <span className="font-semibold text-plate">{t("watchFor")}:</span> {c.watchFor}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6 px-5">
        <h2 className="font-display text-3xl text-chalk">{t("howToWatch")}</h2>
        <p className="mt-1 leading-snug text-plate">{briefing.howToWatch}</p>
        <p className="mt-3 text-sm text-dim">{t("watchTv")}</p>
      </section>

      <div className="absolute inset-x-0 bottom-0 border-t border-line bg-pitch/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <button type="button" onClick={props.onStart} className="w-full rounded-full bg-marigold py-3 font-display text-3xl text-pitch hover:brightness-105">
          {t("startWatching")}
        </button>
        <div className="mt-2 flex items-center gap-2 overflow-x-auto text-sm">
          <span className="shrink-0 text-dim">{t("jumpTo")}</span>
          {props.chapters
            .filter((c) => c.at >= 0)
            .map((c) => (
              <button key={c.id} type="button" onClick={() => props.onJump(c.at)} className="shrink-0 rounded-full border border-line px-3 py-1 text-chalk hover:bg-board hover:text-plate">
                {chapterLabel(c, t, teamName(A, profile.lang))}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
