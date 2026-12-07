"use client";

import { Logo } from "@/components/Logo";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LANGS, type CardSet, type Lang, type Level, type Side } from "@/lib/content/schema";
import { LANGUAGE_NAMES, teamName, translator } from "@/lib/i18n/strings";
import type { MatchSummary } from "@/lib/match/registry";
import { clearResume, saveProfile, useResume } from "@/lib/client/session";
import { watchUrl } from "@/lib/content/profile";
import { BallArt } from "@/components/BallArt";
import { Crest, CrestPair } from "@/components/Crest";

type Step = "lang" | "match" | "level" | "team";
const STEPS: Step[] = ["lang", "match", "level", "team"];

interface Draft {
  lang?: Lang;
  matchId?: string;
  level?: Level;
  side?: Side;
}

function Row({ onClick, children, selected }: { onClick: () => void; children: React.ReactNode; selected?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group mb-3 flex w-full items-center gap-4 rounded-2xl bg-board px-4 py-4 text-left transition-colors hover:bg-board-2 ${selected ? "ring-2 ring-plate" : ""}`}
    >
      {children}
      <span className="ml-auto shrink-0 font-display text-3xl text-dim transition-transform group-hover:translate-x-0.5 group-hover:text-plate" aria-hidden>
        ›
      </span>
    </button>
  );
}

export function Setup({ matches, upcoming = [] }: { matches: MatchSummary[]; upcoming?: MatchSummary[] }) {
  const router = useRouter();
  const storedResume = useResume();
  const resume = matches.some((match) => match.id === storedResume?.profile.matchId) ? storedResume : null;
  const [step, setStep] = useState<Step>("lang");
  const [choices, setDraft] = useState<Draft>({});
  const draft: Draft = { ...resume?.profile, ...choices };
  const [pitch, setPitch] = useState<CardSet["briefing"]["teamPitch"] | null>(null);

  // load the AI's "why support this team" lines for the team step
  useEffect(() => {
    if (step !== "team" || !draft.matchId || !draft.lang || !draft.level) return;
    let alive = true;
    fetch(`/cards/${draft.matchId}/${draft.lang}.${draft.level}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((set: CardSet | null) => alive && setPitch(set?.briefing?.teamPitch ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [step, draft.matchId, draft.lang, draft.level]);

  const lang = draft.lang ?? "en";
  const t = translator(lang);
  const match = matches.find((m) => m.id === draft.matchId);
  const index = STEPS.indexOf(step);

  const choose = (patch: Draft, next?: Step) => {
    setDraft((d) => ({ ...d, ...patch }));
    if (next) setStep(next);
  };

  // choosing a side is the last step: go straight to the match
  const finish = (side: Side) => {
    const final = { ...draft, side };
    if (!final.matchId || !final.level) return;
    saveProfile({ matchId: final.matchId, side, level: final.level, lang: final.lang ?? "en" });
    const q = new URLSearchParams({ side, lang: final.lang ?? "en", level: final.level });
    router.push(`/watch/${final.matchId}?${q}`);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="caps flex items-center gap-2 font-display text-3xl font-semibold text-plate">
          <Logo size={30} />
          Kya Hua?
        </p>
        {index > 0 && (
          <button type="button" onClick={() => setStep(STEPS[index - 1])} className="glass min-h-10 rounded-full px-4 text-plate hover:bg-white/20">
            {t("back")}
          </button>
        )}
      </header>
      <div className="mx-5 mt-3 h-1 rounded-full bg-white/15" aria-hidden>
        <div className="h-1 rounded-full bg-plate transition-[width] duration-300" style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} />
      </div>

      <AnimatePresence mode="wait">
        <motion.main
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.18 }}
          className="scroll-quiet flex-1 overflow-y-auto px-5 pb-8 pt-5"
        >
          {step === "lang" && (
            <>
              {resume && <div className="glass mb-4 rounded-[28px] p-4">
                <button type="button" onClick={() => router.push(watchUrl(resume.profile, resume.at))} className="min-h-12 w-full rounded-full bg-plate px-4 font-semibold text-hot">{t("resume")}</button>
                <button type="button" onClick={() => { clearResume(); window.location.reload(); }} className="mt-2 min-h-11 w-full text-chalk underline">{t("startOver")}</button>
              </div>}
              <div className="card-hot relative overflow-hidden rounded-[28px] px-5 pb-6 pt-6">
                <BallArt className="pointer-events-none absolute -right-20 -top-12 size-52" />
                <p className="relative text-white/90">Let&apos;s get started</p>
                <h1 className="relative mt-1 font-display font-semibold">
                  <span className="caps block text-6xl leading-[0.85]">
                    Pick your
                    <br />
                    language
                  </span>
                  <span lang="hi" className="mt-3 block text-2xl font-medium text-white/90">अपनी भाषा चुनें</span>
                  <span lang="mr" className="block text-2xl font-medium text-white/90">तुमची भाषा निवडा</span>
                </h1>
              </div>
              <div className="mt-4">
                {LANGS.map((l) => (
                  <Row key={l} selected={draft.lang === l} onClick={() => choose({ lang: l }, "match")}>
                    <span lang={l === "hinglish" ? "hi-Latn" : l} className="font-display text-4xl font-medium">
                      {LANGUAGE_NAMES[l]}
                    </span>
                  </Row>
                ))}
              </div>
              <p className="mt-6 text-chalk">
                For anyone watching cricket with a real fan tonight: what&apos;s happening, why it matters, and what to feel.
              </p>
            </>
          )}

          {step === "match" && (
            <>
              <h1 className="caps font-display text-5xl font-semibold leading-[0.9]">{t("matchQ")}</h1>
              <div className="card-deep mt-4 overflow-hidden rounded-[28px] p-2">
                {matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => choose({ matchId: m.id, side: undefined }, "level")}
                    className={`group flex w-full items-center gap-3 rounded-[22px] px-3 py-4 text-left transition-colors hover:bg-white/10 ${draft.matchId === m.id ? "bg-white/10 ring-2 ring-plate" : ""}`}
                  >
                    <CrestPair flags={m.flags} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-semibold leading-tight">{m.title[lang]}</span>
                      <span className="block text-sm text-white/80">
                        {teamName(m.teams[0], lang)} – {teamName(m.teams[1], lang)}, {m.place[lang]}
                      </span>
                    </span>
                    <span className="shrink-0 font-display text-3xl text-white/70 group-hover:text-white" aria-hidden>
                      ›
                    </span>
                  </button>
                ))}
                <p className="px-3 pb-2 text-sm text-white/80">{t("replayOf")}</p>
                {upcoming.length > 0 && (
                  <section className="mt-2 border-t border-white/10 px-3 pt-4" aria-labelledby="more-matches">
                    <h2 id="more-matches" className="caps font-display text-2xl font-semibold text-white/90">
                      {t("moreMatches")}
                    </h2>
                    <ul className="mt-1">
                      {upcoming.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 border-b border-white/10 py-4 opacity-60 last:border-b-0">
                          <span className="grayscale">
                            <CrestPair flags={m.flags} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold leading-tight">{m.title[lang]}</span>
                            <span className="block text-sm text-white/80">
                              {teamName(m.teams[0], lang)} – {teamName(m.teams[1], lang)}, {m.place[lang]}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-full border border-white/25 px-2 py-0.5 text-xs text-white/80">{t("soon")}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </>
          )}

          {step === "level" && (
            <>
              <h1 className="caps font-display text-5xl font-semibold leading-[0.9]">{t("levelQ")}</h1>
              <div className="mt-4 space-y-3">
                {(["new", "basics"] as const).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => choose({ level: lv }, "team")}
                    className={`group flex min-h-36 w-full items-end gap-4 rounded-[28px] p-5 text-left transition-[filter] hover:brightness-110 ${lv === "new" ? "card-hot" : "card-deep"} ${draft.level === lv ? "ring-2 ring-plate ring-offset-2 ring-offset-pitch" : ""}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="caps block font-display text-5xl font-semibold leading-[0.9]">{t(lv === "new" ? "levelNew" : "levelBasics")}</span>
                      <span className="mt-2 block leading-snug text-white/90">{t(lv === "new" ? "levelNewHint" : "levelBasicsHint")}</span>
                    </span>
                    <span className="glass grid size-11 shrink-0 place-items-center rounded-full font-display text-3xl transition-transform group-hover:translate-x-0.5" aria-hidden>
                      ›
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === "team" && match && (
            <>
              <h1 className="caps font-display text-5xl font-semibold leading-[0.9]">{t("teamQ")}</h1>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {(["A", "B"] as const).map((s, k) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => finish(s)}
                    className={`card-deep flex min-h-56 flex-col items-start justify-between gap-4 rounded-[28px] p-4 text-left transition-[filter] hover:brightness-125 ${draft.side === s ? "ring-2 ring-marigold ring-offset-2 ring-offset-pitch" : ""}`}
                  >
                    <Crest flag={match.flags[k]} size="lg" />
                    <span>
                      <span className="caps block font-display text-4xl font-semibold leading-[0.9]">{teamName(match.teams[k], lang)}</span>
                      <span className="mt-1 inline-block rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold">{t(s === "A" ? "batsFirst" : "chases")}</span>
                      {pitch && <span className="mt-2 block text-sm leading-snug text-white/85">{pitch[s]}</span>}
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => finish("A")} className="glass mt-4 min-h-11 w-full rounded-full px-4 text-plate hover:bg-white/20">
                {t("pickForMe")}
              </button>
            </>
          )}

        </motion.main>
      </AnimatePresence>
    </div>
  );
}
