"use client";

import type { Chapter } from "@/lib/cricket/moments";
import { chapterLabel } from "./sheets";
import type { Briefing as BriefingT, Profile } from "@/lib/content/schema";
import { teamName, type Translate } from "@/lib/i18n/strings";
import type { MatchBundle } from "@/lib/match/bundle";
import { BallArt } from "@/components/BallArt";
import { Crest } from "@/components/Crest";

/** "Suryakumar Yadav" -> "SY": stands in for a player photo. */
function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
}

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
      <div className="px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="card-hot relative overflow-hidden rounded-[28px] px-5 pb-6 pt-5">
          <BallArt className="pointer-events-none absolute -right-16 -top-12 size-48" />
          <p className="relative w-fit rounded-full bg-pitch/40 px-3 py-0.5 text-sm font-medium">{props.title}</p>
          <div className="relative mt-4 flex items-center gap-2" aria-hidden>
            <Crest flag={bundle.teamInfo[A].flag} size="md" />
            <span className="text-xs font-semibold text-white/80">vs</span>
            <Crest flag={bundle.teamInfo[B].flag} size="md" />
          </div>
          <h1 className="caps relative mt-4 font-display text-[40px] font-semibold leading-[0.9]">{briefing.hook}</h1>
        </div>
      </div>
      <div className="px-5">
        <p className="mt-5 text-lg leading-snug text-plate">{briefing.stakes}</p>
        <p className="mt-4 rounded-2xl border-l-4 border-marigold bg-board px-4 py-3 text-lg font-medium leading-snug">
          {bundle.teamInfo[yours].flag} {briefing.teamPitch[profile.side]}
        </p>
      </div>

      <section className="mt-8 px-3">
        <h2 className="caps px-2 font-display text-3xl font-semibold text-plate">{t("briefingCast")}</h2>
        <ul className="mt-3 space-y-3">
          {briefing.cast.map((c) => {
            const p = players.get(c.player);
            if (!p) return null;
            return (
              <li key={c.player} className="rounded-[24px] bg-board p-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
                <div className="flex items-center gap-3">
                  <span className="relative shrink-0" aria-hidden>
                    <span className="grid size-14 place-items-center rounded-full bg-plate pt-1 font-display text-3xl font-semibold text-hot">{initials(p.name)}</span>
                    <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-pitch text-sm leading-none">{bundle.teamInfo[p.team].flag}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-[30px] font-semibold leading-[0.95]">{p.name}</span>
                    <span className="block text-sm text-dim">{teamName(p.team, profile.lang)}</span>
                  </span>
                </div>
                <p className="mt-3 font-semibold text-marigold">{c.tagline}</p>
                <p className="mt-1 leading-snug text-plate">{c.story}</p>
                <p className="mt-1 text-sm leading-snug text-chalk">
                  <span className="font-semibold text-plate">{t("watchFor")}:</span> {c.watchFor}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mx-3 mt-6 rounded-[28px] card-deep p-5">
        <h2 className="caps font-display text-3xl font-semibold">{t("howToWatch")}</h2>
        <p className="mt-1 leading-snug text-plate">{briefing.howToWatch}</p>
        <p className="mt-3 text-sm text-chalk">{t("watchTv")}</p>
      </section>

      <div className="absolute inset-x-0 bottom-0 border-t border-white/10 bg-pitch/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <button type="button" onClick={props.onStart} className="caps flex h-14 w-full items-center justify-center rounded-full bg-plate font-display text-3xl font-semibold text-hot hover:brightness-95">
          {/* Teko's Latin capitals sit high in their box: nudge them to the optical centre (Devanagari already sits centred) */}
          <span className={`inline-block ${profile.lang === "hi" || profile.lang === "mr" ? "" : "translate-y-[0.06em]"}`}>{t("startWatching")}</span>
        </button>
        <div className="mt-2 flex items-center gap-2 overflow-x-auto text-sm">
          <span className="shrink-0 text-dim">{t("jumpTo")}</span>
          {props.chapters
            .filter((c) => c.at >= 0)
            .map((c) => (
              <button key={c.id} type="button" onClick={() => props.onJump(c.at)} className="glass shrink-0 rounded-full px-3 py-1 text-plate hover:bg-white/20">
                {chapterLabel(c, t, teamName(A, profile.lang))}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
