"use client";

import type { Chapter } from "@/lib/cricket/moments";
import type { Briefing as BriefingT, Profile } from "@/lib/content/schema";
import { teamName, type Translate } from "@/lib/i18n/strings";
import type { MatchBundle } from "@/lib/match/bundle";
import { BallArt } from "@/components/BallArt";
import { Crest } from "@/components/Crest";
import { Flag } from "@/components/Flag";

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
  /** Opens the full chapter list. */
  onChapters: () => void;
  /** Set when the AI cards for this language are missing: the text below is English. */
  contentLang?: string;
}) {
  const { briefing, bundle, profile, t } = props;
  const [A, B] = bundle.timeline.teams;
  const players = new Map(Object.entries(bundle.squads).flatMap(([team, ps]) => ps.map((p) => [p.id, { ...p, team }] as const)));
  const yours = profile.side === "A" ? A : B;
  const last5 = props.chapters.find((c) => c.id === "last5");

  return (
    <div className="scroll-quiet h-full overflow-y-auto pb-40">
      {/* said in the viewer's language, before any English text */}
      {props.contentLang && (
        <p role="status" className="glass mx-3 mt-[max(0.75rem,env(safe-area-inset-top))] rounded-2xl px-4 py-2.5 text-sm leading-snug text-plate">
          <span className="font-semibold">{t("englishFallback")}.</span> {t("englishFallbackWhy")}
        </p>
      )}
      <div className="px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="card-hot relative overflow-hidden rounded-[28px] px-5 pb-6 pt-5">
          <BallArt className="pointer-events-none absolute -right-16 -top-12 size-48" />
          <p className="relative w-fit rounded-full bg-pitch/40 px-3 py-0.5 text-sm font-medium">{props.title}</p>
          <div className="relative mt-4 flex items-center gap-2" aria-hidden>
            <Crest flag={bundle.teamInfo[A].flag} size="md" />
            <span className="rounded-full bg-pitch/45 px-1.5 py-px text-[11px] font-semibold text-white">vs</span>
            <Crest flag={bundle.teamInfo[B].flag} size="md" />
          </div>
          <h1 lang={props.contentLang} className="caps relative mt-4 font-display text-[34px] font-semibold leading-[0.92]">{briefing.hook}</h1>
        </div>
      </div>
      <div className="px-5">
        <p lang={props.contentLang} className="mt-5 text-lg leading-snug text-plate">{briefing.stakes}</p>
        <p lang={props.contentLang} className="mt-4 rounded-2xl border-l-4 border-marigold bg-board px-4 py-3 text-lg font-medium leading-snug">
          <Flag emoji={bundle.teamInfo[yours].flag} className="mr-2 inline-block w-[1.2em] align-[-0.1em]" />
          {briefing.teamPitch[profile.side]}
        </p>
      </div>

      {/* the stakes stay up front; the players and the format are optional, one tap away */}
      <details className="group mx-3 mt-6 rounded-[24px] bg-board shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
          <span className="caps min-w-0 flex-1 font-display text-2xl font-semibold">
            {t("briefingCast")} ({briefing.cast.filter((c) => players.has(c.player)).length})
          </span>
          <span className="flex -space-x-2" aria-hidden>
            {briefing.cast.map((c) => {
              const p = players.get(c.player);
              return p ? (
                <span key={c.player} className="grid size-8 place-items-center rounded-full bg-plate font-display text-base font-semibold text-hot ring-2 ring-board">
                  {initials(p.name)}
                </span>
              ) : null;
            })}
          </span>
          <span className="text-chalk transition-transform group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </summary>
        <ul className="space-y-3 px-3 pb-3">
          {briefing.cast.map((c) => {
            const p = players.get(c.player);
            if (!p) return null;
            return (
              <li key={c.player} className="rounded-[20px] bg-pitch/50 p-4">
                <div className="flex items-center gap-3">
                  <span className="relative shrink-0" aria-hidden>
                    <span className="grid size-14 place-items-center rounded-full bg-plate pt-1 font-display text-3xl font-semibold text-hot">{initials(p.name)}</span>
                    <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-pitch text-sm leading-none">
                      <Flag emoji={bundle.teamInfo[p.team].flag} className="w-[66%]" />
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-[30px] font-semibold leading-[0.95]">{p.name}</span>
                    <span className="block text-sm text-dim">{teamName(p.team, profile.lang)}</span>
                  </span>
                </div>
                <p lang={props.contentLang} className="mt-3 font-semibold text-marigold">{c.tagline}</p>
                <p lang={props.contentLang} className="mt-1 leading-snug text-plate">{c.story}</p>
                <p className="mt-1 text-sm leading-snug text-chalk">
                  <span className="font-semibold text-plate">{t("watchFor")}:</span> <span lang={props.contentLang}>{c.watchFor}</span>
                </p>
              </li>
            );
          })}
        </ul>
      </details>

      <details className="group mx-3 mt-3 rounded-[24px] bg-board shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
          <span className="caps min-w-0 flex-1 font-display text-2xl font-semibold">{t("howToWatch")}</span>
          <span className="text-chalk transition-transform group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </summary>
        <div className="px-4 pb-4">
          <p lang={props.contentLang} className="leading-snug text-plate">{briefing.howToWatch}</p>
          <p className="mt-3 text-sm text-chalk">{t("watchTv")}</p>
        </div>
      </details>

      {/* two clear ways in: the whole match, or straight to the drama; the rest under "other places" */}
      <div className="absolute inset-x-0 bottom-0 border-t border-white/10 bg-pitch/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <button type="button" onClick={props.onStart} className="caps flex h-14 w-full items-center justify-center rounded-full bg-plate font-display text-[26px] font-semibold text-hot hover:brightness-95">
          {/* Teko's Latin capitals sit high in their box: nudge them to the optical centre (Devanagari already sits centred) */}
          <span className={`inline-block ${profile.lang === "hi" || profile.lang === "mr" ? "" : "translate-y-[0.06em]"}`}>{t("startBeginning")}</span>
        </button>
        <div className="mt-2 flex items-center gap-2">
          {last5 && (
            <button type="button" onClick={() => props.onJump(last5.at)} className="glass min-h-11 flex-1 rounded-full px-4 font-semibold text-plate hover:bg-white/20">
              {t("tryLast5")}
            </button>
          )}
          <button type="button" onClick={props.onChapters} className="min-h-11 shrink-0 px-2 text-sm text-chalk underline underline-offset-4 hover:text-plate">
            {t("morePlaces")}
          </button>
        </div>
      </div>
    </div>
  );
}
