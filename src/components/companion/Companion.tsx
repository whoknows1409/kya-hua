"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fallbackBriefing, fallbackCard } from "@/lib/content/fallback";
import { offlineAnswer } from "@/lib/content/offline";
import { profileFromParams, watchUrl } from "@/lib/content/profile";
import type { MomentCard, Profile } from "@/lib/content/schema";
import { matchContext } from "@/lib/cricket/context";
import { useClientReady, useResume, saveResume, saveProfile } from "@/lib/client/session";
import { retryLive, useLiveFailure } from "@/lib/client/live";
import { oversText } from "@/lib/cricket/engine";
import { STRUCTURAL, type Moment } from "@/lib/cricket/moments";
import { LANG_TAG, teamName, translator } from "@/lib/i18n/strings";
import { namesFor, type MatchBundle } from "@/lib/match/bundle";
import type { MatchSummary } from "@/lib/match/registry";
import { Briefing } from "./Briefing";
import { FeedItem } from "./Feed";
import { GuideBackdrop, GuideCallout, guideSeen, lift, markGuideSeen, type GuideStep } from "./Guide";
import { Dock, ReplayBar, Rope, ScoreStrip } from "./parts";
import { StoryLine } from "./StoryLine";
import { Ask, Catchup, Chapters, Menu, Share, Sheet } from "./sheets";
import { useCards } from "./useCards";
import { SPEEDS, useReplay, type Speed } from "./useReplay";
import { Preferences } from "./Preferences";

type SheetName = "catchup" | "ask" | "share" | "chapters" | "menu" | "preferences" | "score" | null;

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
  const clientReady = useClientReady();
  const saved = useResume();
  // Position changes must not recreate the profile or restart live requests.
  const profileParams = new URLSearchParams(Array.from(params.entries()).filter(([key]) => ["side", "lang", "level", "interest"].includes(key))).toString();
  const profile = useMemo(() => profileFromParams(summary.id, new URLSearchParams(profileParams)), [summary.id, profileParams]);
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
  if (!clientReady) return <Placeholder />;
  const initialAt = Number(params.get("t") ?? -1);
  const resume = saved?.profile.matchId === summary.id && saved.at === initialAt ? saved : null;
  return <Watch key={summary.id} bundle={bundle} summary={summary} profile={profile} initialAt={initialAt} initialSeen={resume?.seenAt ?? -1} initialSpeed={resume?.speed ?? "quick"} otherMatchId={otherMatchId} />;
}

function Watch({ bundle, summary, profile, initialAt, initialSeen, initialSpeed, otherMatchId }: { bundle: MatchBundle; summary: MatchSummary; profile: NonNullable<ReturnType<typeof profileFromParams>>; initialAt: number; initialSeen: number; initialSpeed: Speed; otherMatchId: string | null }) {
  const { timeline, moments, chapters } = bundle;
  const t = translator(profile.lang);
  const cards = useCards(profile.matchId, profile.lang, profile.level);
  const [startAt] = useState(() => Number.isFinite(initialAt) ? Math.max(-1, Math.min(timeline.balls.length - 1, Math.floor(initialAt))) : -1);
  const replay = useReplay(timeline.balls, startAt, initialSpeed);
  const { pos, finished } = replay;
  const [started, setStarted] = useState(startAt >= 0);
  // someone joining mid-match from a shared link has seen nothing yet: Kya hua? catches them up on it all
  const [seenAt, setSeenAt] = useState(Math.min(initialSeen, startAt));
  const [sheet, setSheet] = useState<SheetName>(null);
  const [catchup, setCatchup] = useState<{ from: number; to: number; profile: Profile } | null>(null);
  const catchupComplete = useRef<number | null>(null);
  const catchupReady = useCallback((to: number) => { catchupComplete.current = to; }, []);
  const liveFailure = useLiveFailure();
  const [nudge, setNudge] = useState<{ key: number; text: string } | null>(null);
  // one older card can be opened at a time; the newest is always open
  const [openId, setOpenId] = useState<string | null>(null);
  const [guide, setGuide] = useState<GuideStep | null>(null);
  const { setPlaying } = replay;
  const prevPos = useRef(pos);

  useEffect(() => {
    if (!started) return;
    saveResume({ profile, at: pos, seenAt, speed: replay.speed });
    const url = watchUrl(profile, pos);
    if (`${window.location.pathname}${window.location.search}` !== url) window.history.replaceState(null, "", url);
  }, [profile, pos, seenAt, replay.speed, started]);

  useEffect(() => {
    if (!nudge) return;
    const timer = window.setTimeout(() => setNudge(null), 3200);
    return () => window.clearTimeout(timer);
  }, [nudge]);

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
  const offline = (question: string, at: number) => {
    const context = matchContext(timeline, at, profile.lang);
    const atBall = context.ball;
    const earlier = told.filter((m) => m.at >= 0 && m.at <= at).reverse();
    const earlierBall = earlier[0] ? timeline.balls[earlier[0].at] : undefined;
    return offlineAnswer(question, {
      latest: earlier.map(cardFor),
      briefing: set?.briefing ?? null,
      involved: atBall ? [atBall.batter, atBall.nonStriker, atBall.bowler] : [],
      nameOf: namesFor(bundle).full,
      side: profile.side,
      suggestions: { tense: t("q1"), watch: t("q2"), score: t("q3") },
      note: t("askOffline"),
      current: context.summary,
      previousLabel: earlierBall ? `${t("previousMoment")} · ${t("atBall", { inning: earlierBall.inning, over: oversText(earlierBall.legalBalls) })}` : t("previousMoment"),
    });
  };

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
    if (!started) replay.setPlaying(true);
    setSeenAt((seen) => Math.min(seen, at));
    setSheet(null);
  };
  const closeCatchup = () => {
    if (catchupComplete.current !== null) setSeenAt((seen) => Math.max(seen, catchupComplete.current!));
    setSheet(null);
  };
  const openCatchup = () => {
    const from = sheet === "catchup" && catchupComplete.current !== null ? catchupComplete.current : seenAt;
    if (sheet === "catchup" && catchupComplete.current !== null) setSeenAt(from);
    catchupComplete.current = null;
    setCatchup({ from, to: pos, profile });
    setSheet("catchup");
  };
  const savePreferences = (next: Profile) => {
    saveProfile(next);
    window.history.replaceState(null, "", watchUrl(next, started ? pos : undefined));
    setSheet(null);
  };
  const catchupMissed = useMemo(() => catchup ? biggest(told.filter((m) => m.at > catchup.from && m.at <= catchup.to), 6).map((mo) => ({ mo, card: cardFor(mo) })) : [], [catchup, told, cardFor]);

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
          <h1 className="sr-only">{summary.title[profile.lang]}</h1>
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
            <ScoreStrip timeline={timeline} pos={pos} lang={profile.lang} t={t} flags={flags} level={profile.level} onExplain={() => setSheet("score")} />
            <Rope yourTeam={yourTeam} theirTeam={theirTeam} yourWp={yourWp} lang={profile.lang} t={t} flags={flags} finished={finished} watchNow={watchNow}>
              {!finished && <StoryLine timeline={timeline} pos={pos} side={profile.side} height={36} label={t("storyAria")} description={t("trendSummary", { team: teamName(yourTeam, profile.lang), start: Math.round((profile.side === "A" ? timeline.wpStart : 1 - timeline.wpStart) * 100), now: Math.round(yourWp * 100) })} />}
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
            {liveFailure && <div role="status" className="flex items-center justify-between gap-2 border-t border-line bg-board px-3 text-sm text-chalk"><span>{t(liveFailure === "rate" ? "rateLimited" : "savedAnswers")}</span><button type="button" onClick={retryLive} className="min-h-11 shrink-0 px-2 text-marigold underline">{t("retryAI")}</button></div>}
            <Dock t={t} missed={missed.filter((m) => m.kind !== "start").length} onKyaHua={openCatchup} onAsk={() => setSheet("ask")} />
          </div>
          {guide !== null && <GuideBackdrop />}

          {nudge && (
            <div key={nudge.key} role="status" className="lookup pointer-events-none absolute inset-x-3 top-3 z-20 rounded-lg bg-marigold px-4 py-2 text-pitch shadow-lg">
              <p className="font-display text-3xl leading-none">{t("lookUp")}</p>
              <p className="font-semibold leading-tight">{nudge.text}</p>
            </div>
          )}
        </>
      )}

      <Sheet open={sheet === "catchup"} onClose={closeCatchup} title={t("catchupTitle")} t={t}>
        {catchup && <>
          <p className="mb-3 text-sm text-chalk">{catchup.to >= 0 ? t("caughtThrough", { over: oversText(timeline.balls[catchup.to].legalBalls), inning: timeline.balls[catchup.to].inning }) : t("beforeStart")}</p>
          <Catchup key={`${catchup.from}:${catchup.to}`} profile={catchup.profile} from={catchup.from} to={catchup.to} missed={catchupMissed} t={t} onReady={catchupReady} />
          {pos > catchup.to && <button type="button" onClick={openCatchup} className="mt-3 min-h-11 rounded-full border border-dim px-4">{t("refreshCatchup")}</button>}
        </>}
      </Sheet>
      <Sheet open={sheet === "ask"} onClose={() => setSheet(null)} title={t("ask")} t={t} keepMounted>
        <Ask profile={profile} at={pos} t={t} offline={offline} active={sheet === "ask"} />
      </Sheet>
      <Sheet open={sheet === "share"} onClose={() => setSheet(null)} title={t("share")} t={t}>
        <Share profile={profile} at={pos} t={t} />
      </Sheet>
      <Sheet open={sheet === "chapters"} onClose={() => setSheet(null)} title={t("jumpTo")} t={t}>
        <Chapters chapters={chapters} current={pos} onJump={jump} t={t} balls={timeline.balls} />
      </Sheet>
      <Sheet open={sheet === "menu"} onClose={() => setSheet(null)} title={t("menu")} t={t}>
        <Menu t={t} profile={profile} at={pos} onShare={() => setSheet("share")} onPreferences={() => setSheet("preferences")} />
      </Sheet>
      <Sheet open={sheet === "preferences"} onClose={() => setSheet(null)} title={t("preferences")} t={t}>
        <Preferences profile={profile} teams={timeline.teams} onSave={savePreferences} t={t} />
      </Sheet>
      <Sheet open={sheet === "score"} onClose={() => setSheet(null)} title={t("scoreDetails")} t={t}>
        {ball && <div className="space-y-3 pb-3">
          <p className="text-lg font-semibold">{matchContext(timeline, pos, profile.lang).batting}</p>
          <p className="font-display text-4xl"><span className="plate px-2">{ball.score}/{ball.wickets}</span></p>
          <p>{matchContext(timeline, pos, profile.lang).score}</p>
          <p>{matchContext(timeline, pos, profile.lang).overs}</p>
          <p className="text-chalk">{t("scoreHint")}</p>
          {ball.inning === 2 && <p className="text-chalk">{t("target", { n: timeline.target })}</p>}
        </div>}
      </Sheet>
    </div>
  );
}
