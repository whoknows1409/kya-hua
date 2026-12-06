"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fallbackBriefing, fallbackCard } from "@/lib/content/fallback";
import { offlineAnswer } from "@/lib/content/offline";
import { profileFromParams } from "@/lib/content/profile";
import type { MomentCard } from "@/lib/content/schema";
import { STRUCTURAL, type Moment } from "@/lib/cricket/moments";
import { LANG_TAG, translator } from "@/lib/i18n/strings";
import { namesFor, type MatchBundle } from "@/lib/match/bundle";
import type { MatchSummary } from "@/lib/match/registry";
import { Briefing } from "./Briefing";
import { FeedItem } from "./Feed";
import { GuideBackdrop, GuideCallout, guideSeen, lift, markGuideSeen, type GuideStep } from "./Guide";
import { Dock, ReplayBar, Rope, ScoreStrip } from "./parts";
import { StoryLine } from "./StoryLine";
import { Ask, Catchup, Chapters, Menu, Share, Sheet } from "./sheets";
import { useCards } from "./useCards";
import { SPEEDS, useReplay } from "./useReplay";

type SheetName = "catchup" | "ask" | "share" | "chapters" | "menu" | null;

/** Shown for the moment it takes to load the cards, so no other language flashes up. */
function Placeholder() {
  return (
    <div className="grid h-full place-items-center" aria-busy="true">
      <p className="animate-pulse font-display text-5xl text-marigold motion-reduce:animate-none">Kya Hua?</p>
    </div>
  );
}

function FeedPlaceholder() {
  return (
    <div className="space-y-3 p-4" aria-busy="true">
      {[0, 1].map((k) => (
        <div key={k} className="h-28 animate-pulse rounded-md bg-board/60 motion-reduce:animate-none" />
      ))}
    </div>
  );
}

/** The n moments that moved the match most, kept in match order. */
function biggest(moments: Moment[], n: number): Moment[] {
  const swing = (m: Moment) => Math.abs(m.wpAfter - m.wpBefore) + (m.kind === "innings_break" ? 1 : 0);
  const top = new Set([...moments].filter((m) => m.kind !== "start").sort((a, b) => swing(b) - swing(a)).slice(0, n));
  return moments.filter((m) => top.has(m));
}

/** A moment worth buzzing the phone for: the match moved a lot. */
const isNudge = (m: Moment) => Math.abs(m.wpAfter - m.wpBefore) >= 0.07 || (m.kind === "wicket" && m.importance >= 10) || m.kind === "final_over";

export function Companion({ bundle, summary, otherMatchId }: { bundle: MatchBundle; summary: MatchSummary; otherMatchId: string | null }) {
  const params = useSearchParams();
  const profile = useMemo(() => profileFromParams(summary.id, new URLSearchParams(params.toString())), [summary.id, params]);
  if (!profile) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div>
          <p className="font-display text-5xl text-marigold">Kya Hua?</p>
          <p className="mt-3 text-lg">Pick a language and a side first.</p>
          <Link href="/" className="mt-6 inline-block rounded-full bg-marigold px-6 py-3 font-semibold text-pitch">
            Set up
          </Link>
        </div>
      </div>
    );
  }
  return <Watch bundle={bundle} summary={summary} profile={profile} initialAt={Number(params.get("t") ?? -1)} otherMatchId={otherMatchId} />;
}

function Watch({ bundle, summary, profile, initialAt, otherMatchId }: { bundle: MatchBundle; summary: MatchSummary; profile: NonNullable<ReturnType<typeof profileFromParams>>; initialAt: number; otherMatchId: string | null }) {
  const { timeline, moments, chapters } = bundle;
  const t = translator(profile.lang);
  const cards = useCards(profile.matchId, profile.lang, profile.level);
  const startAt = Number.isFinite(initialAt) ? Math.max(-1, Math.min(timeline.balls.length - 1, initialAt)) : -1;
  const replay = useReplay(timeline.balls, startAt);
  const { pos, finished } = replay;
  const [started, setStarted] = useState(startAt >= 0);
  // someone joining mid-match from a shared link has seen nothing yet: Kya hua? catches them up on it all
  const [seenAt, setSeenAt] = useState(-1);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [nudge, setNudge] = useState<{ key: number; text: string } | null>(null);
  // one older card can be opened at a time; the newest is always open
  const [openId, setOpenId] = useState<string | null>(null);
  const [guide, setGuide] = useState<GuideStep | null>(null);
  const { setPlaying } = replay;
  const prevPos = useRef(pos);

  const set = cards.status === "ready" ? cards.set : null;
  const cardFor = useCallback((mo: Moment): MomentCard => set?.cards[mo.id] ?? fallbackCard(bundle, mo), [set, bundle]);
  const usingFallback = cards.status === "missing" && profile.lang !== "en";
  // With AI cards loaded, only moments that have a card in the viewer's
  // language are told: never switch to English mid-feed. The plain English
  // fallback is used only when a language has no AI cards at all.
  const loadingCards = cards.status === "loading";
  const told = useMemo(
    () => (set ? moments.filter((m) => set.cards[m.id]) : cards.status === "missing" ? moments : []),
    [set, cards.status, moments],
  );

  const visible = useMemo(() => told.filter((m) => m.at <= pos && (started || m.at < 0)).reverse(), [told, pos, started]);
  const missed = useMemo(() => told.filter((m) => m.at > seenAt && m.at <= pos), [told, seenAt, pos]);
  // the newest real card stays open, even when a stage divider ("last 5 overs") came after it
  const newestCard = visible.find((m) => !STRUCTURAL.has(m.kind) || m.kind === "result")?.id;

  // buzz and flash when something big happens while the replay plays
  useEffect(() => {
    const from = prevPos.current;
    prevPos.current = pos;
    if (!replay.playing || pos <= from) return;
    const big = told.filter((m) => m.at > from && m.at <= pos && isNudge(m)).at(-1);
    if (!big) return;
    setNudge({ key: Date.now(), text: cardFor(big).headline });
    if ("vibrate" in navigator) navigator.vibrate?.([90, 60, 90]);
  }, [pos, replay.playing, told, cardFor]);

  const [A, B] = timeline.teams;
  const yourTeam = profile.side === "A" ? A : B;
  const theirTeam = profile.side === "A" ? B : A;
  const wpA = pos >= 0 ? timeline.balls[pos].wpA : timeline.wpStart;
  const yourWp = profile.side === "A" ? wpA : 1 - wpA;
  const ball = pos >= 0 ? timeline.balls[pos] : undefined;
  const watchNow = Boolean(ball && ball.phase === "death" && yourWp > 0.2 && yourWp < 0.8);
  const flags = bundle.teamInfo ? Object.fromEntries(Object.entries(bundle.teamInfo).map(([k, v]) => [k, v.flag])) : {};

  // "Ask" without live AI: answered from the cards and briefing already on screen
  const offline = (question: string) =>
    offlineAnswer(question, {
      latest: visible.filter((m) => m.at >= 0).map(cardFor),
      briefing: set?.briefing ?? null,
      involved: ball ? [ball.batter, ball.nonStriker, ball.bowler] : [],
      nameOf: namesFor(bundle).full,
      side: profile.side,
      suggestions: { tense: t("q1"), watch: t("q2"), score: t("q3") },
      note: t("askOffline"),
    });

  // first visit: a three-step guide, once the live screen has settled
  useEffect(() => {
    if (!started || loadingCards || guide !== null || guideSeen()) return;
    const timer = window.setTimeout(() => {
      setGuide(1);
      setPlaying(false);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [started, loadingCards, guide, setPlaying]);
  const finishGuide = () => {
    markGuideSeen();
    setGuide(null);
    setPlaying(true);
  };
  const nextGuide = () => setGuide((g) => (g && g < 3 ? ((g + 1) as GuideStep) : g));

  const start = () => {
    setStarted(true);
    setSeenAt(-1);
    replay.setPlaying(true);
  };
  const jump = (at: number) => {
    setStarted(true);
    replay.seek(at);
    replay.setPlaying(true);
    setSheet(null);
  };
  const closeCatchup = () => {
    setSeenAt(pos);
    setSheet(null);
  };

  const learned = useMemo(() => {
    if (!finished) return [];
    const seen = new Map<string, string>();
    for (const mo of told) for (const term of cardFor(mo).terms) if (!seen.has(term.term.toLowerCase())) seen.set(term.term.toLowerCase(), term.term);
    return [...seen.values()];
  }, [finished, told, cardFor]);


  return (
    <div lang={LANG_TAG[profile.lang]} className="relative flex h-full flex-col">
      {!started && loadingCards ? (
        <Placeholder />
      ) : !started ? (
        <Briefing
          briefing={set?.briefing ?? fallbackBriefing(bundle)}
          bundle={bundle}
          profile={profile}
          title={summary.title[profile.lang]}
          t={t}
          chapters={chapters}
          onStart={start}
          onJump={jump}
        />
      ) : (
        <>
          <ReplayBar
            t={t}
            playing={replay.playing}
            onToggle={() => replay.setPlaying(!replay.playing)}
            speed={replay.speed}
            onSpeed={() => replay.setSpeed(SPEEDS[(SPEEDS.indexOf(replay.speed) + 1) % SPEEDS.length])}
            onChapters={() => setSheet("chapters")}
            onMenu={() => setSheet("menu")}
            finished={finished}
          />
          <div className={lift(guide === 1)}>
            <ScoreStrip timeline={timeline} pos={pos} lang={profile.lang} t={t} flags={flags} />
            <Rope yourTeam={yourTeam} theirTeam={theirTeam} yourWp={yourWp} lang={profile.lang} t={t} flags={flags} finished={finished} watchNow={watchNow}>
              {!finished && <StoryLine timeline={timeline} pos={pos} side={profile.side} height={36} label={t("storyAria")} />}
            </Rope>
          </div>
          {guide === 1 && <GuideCallout step={1} t={t} onNext={nextGuide} onDone={finishGuide} />}
          {usingFallback && <p className="bg-board px-4 py-1 text-sm text-chalk">{t("englishFallback")}</p>}

          <main className={`scroll-quiet flex-1 overflow-y-auto ${lift(guide === 2)}`}>
            {guide === 2 && <GuideCallout step={2} t={t} onNext={nextGuide} onDone={finishGuide} />}
            {finished && (
              <section className="border-b border-line px-4 py-5">
                <h2 className="font-display text-3xl text-chalk">{t("storyTitle")}</h2>
                <p className="text-sm text-chalk">{t("storyHint")}</p>
                <div className="mt-3">
                  <StoryLine timeline={timeline} pos={pos} side={profile.side} height={110} label={t("storyAria")} axis={[t("storyStart"), t("inningsBreak"), t("storyEnd")]} />
                </div>
                <h2 className="mt-6 font-display text-3xl text-chalk">{t("learned")}</h2>
                {learned.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {learned.map((term) => (
                      <li key={term} className="plate px-2 py-0.5 font-semibold">
                        {term}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="button" onClick={() => setSheet("share")} className="rounded-full bg-marigold px-5 py-2 font-semibold text-pitch">
                    {t("share")}
                  </button>
                  {otherMatchId && (
                    <Link href={`/watch/${otherMatchId}?side=A&lang=${profile.lang}&level=${profile.level}${profile.interest ? `&interest=${profile.interest}` : ""}`} className="rounded-full border border-line px-5 py-2 text-plate hover:bg-board">
                      {t("watchOther")}
                    </Link>
                  )}
                </div>
              </section>
            )}
            {loadingCards ? (
              <FeedPlaceholder />
            ) : visible.length === 0 ? (
              <p className="p-6 text-chalk">{t("emptyFeed")}</p>
            ) : (
              <ol>
                {visible.map((mo, k) => (
                  <FeedItem
                    key={mo.id}
                    mo={mo}
                    card={cardFor(mo)}
                    bundle={bundle}
                    profile={profile}
                    t={t}
                    latest={k === 0 || mo.id === newestCard}
                    expanded={mo.id === newestCard || mo.id === openId}
                    onToggle={() => setOpenId((id) => (id === mo.id ? null : mo.id))}
                  />
                ))}
              </ol>
            )}
          </main>

          {guide === 3 && <GuideCallout step={3} t={t} onNext={nextGuide} onDone={finishGuide} />}
          <div className={lift(guide === 3)}>
            <Dock t={t} missed={missed.filter((m) => m.kind !== "start").length} onKyaHua={() => setSheet("catchup")} onAsk={() => setSheet("ask")} />
          </div>
          {guide !== null && <GuideBackdrop />}

          {nudge && (
            <div key={nudge.key} role="status" className="lookup pointer-events-none absolute inset-x-3 top-3 z-20 rounded-lg bg-marigold px-4 py-2 text-pitch shadow-lg" onAnimationEnd={() => setNudge(null)}>
              <p className="font-display text-3xl leading-none">{t("lookUp")}</p>
              <p className="font-semibold leading-tight">{nudge.text}</p>
            </div>
          )}
        </>
      )}

      <Sheet open={sheet === "catchup"} onClose={closeCatchup} title={t("catchupTitle")} t={t}>
        <Catchup profile={profile} from={seenAt} to={pos} missed={biggest(missed, 6).map((mo) => ({ mo, card: cardFor(mo) }))} t={t} />
      </Sheet>
      <Sheet open={sheet === "ask"} onClose={() => setSheet(null)} title={t("ask")} t={t}>
        <Ask profile={profile} at={pos} t={t} offline={offline} />
      </Sheet>
      <Sheet open={sheet === "share"} onClose={() => setSheet(null)} title={t("share")} t={t}>
        <Share profile={profile} at={pos} t={t} />
      </Sheet>
      <Sheet open={sheet === "chapters"} onClose={() => setSheet(null)} title={t("jumpTo")} t={t}>
        <Chapters chapters={chapters} current={pos} onJump={jump} t={t} balls={timeline.balls} />
      </Sheet>
      <Sheet open={sheet === "menu"} onClose={() => setSheet(null)} title={t("menu")} t={t}>
        <Menu t={t} onShare={() => setSheet("share")} />
      </Sheet>
    </div>
  );
}
