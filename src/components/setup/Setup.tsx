"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { INTERESTS, LANGS, type CardSet, type Interest, type Lang, type Level, type Side } from "@/lib/content/schema";
import { INTEREST_NAMES, LANGUAGE_NAMES, teamName, translator } from "@/lib/i18n/strings";
import type { MatchSummary } from "@/lib/match/registry";
import { clearResume, saveProfile, useResume } from "@/lib/client/session";
import { watchUrl } from "@/lib/content/profile";

type Step = "lang" | "match" | "level" | "team" | "interest";
const STEPS: Step[] = ["lang", "match", "level", "team", "interest"];

interface Draft {
  lang?: Lang;
  matchId?: string;
  level?: Level;
  side?: Side;
  interest?: Interest;
}

function Row({ onClick, children, selected }: { onClick: () => void; children: React.ReactNode; selected?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-4 border-b border-line px-1 py-4 text-left transition-colors hover:bg-board/60 ${selected ? "bg-board" : ""}`}
    >
      {children}
    </button>
  );
}

export function Setup({ matches }: { matches: MatchSummary[] }) {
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

  const finish = (interest?: Interest) => {
    const final = { ...draft, interest };
    if (!final.matchId || !final.side || !final.level) return;
    saveProfile({ ...final, matchId: final.matchId, side: final.side, level: final.level, lang: final.lang ?? "en" });
    const q = new URLSearchParams({ side: final.side, lang: final.lang ?? "en", level: final.level });
    if (interest) q.set("interest", interest);
    router.push(`/watch/${final.matchId}?${q}`);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="font-display text-3xl text-marigold">Kya Hua?</p>
        {index > 0 && (
          <button type="button" onClick={() => setStep(STEPS[index - 1])} className="px-2 py-1 text-chalk hover:text-plate">
            {t("back")}
          </button>
        )}
      </header>
      <div className="mx-5 mt-3 h-1 rounded-full bg-board" aria-hidden>
        <div className="h-1 rounded-full bg-marigold transition-[width] duration-300" style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} />
      </div>

      <AnimatePresence mode="wait">
        <motion.main
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.18 }}
          className="scroll-quiet flex-1 overflow-y-auto px-5 pb-8 pt-8"
        >
          {step === "lang" && (
            <>
              {resume && <div className="mb-6 rounded-lg border border-line bg-board p-4">
                <button type="button" onClick={() => router.push(watchUrl(resume.profile, resume.at))} className="min-h-12 w-full rounded-full bg-marigold px-4 font-semibold text-pitch">{t("resume")}</button>
                <button type="button" onClick={() => { clearResume(); window.location.reload(); }} className="mt-2 min-h-11 w-full text-chalk underline">{t("startOver")}</button>
              </div>}
              <h1 className="font-display text-4xl leading-none">
                Pick your language
                <span lang="hi" className="mt-1 block text-2xl text-chalk">अपनी भाषा चुनें</span>
                <span lang="mr" className="block text-2xl text-chalk">तुमची भाषा निवडा</span>
              </h1>
              <div className="mt-6">
                {LANGS.map((l) => (
                  <Row key={l} selected={draft.lang === l} onClick={() => choose({ lang: l }, "match")}>
                    <span lang={l === "hinglish" ? "hi-Latn" : l} className="font-display text-5xl">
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
              <h1 className="font-display text-4xl leading-none">{t("matchQ")}</h1>
              <div className="mt-6">
                {matches.map((m) => (
                  <Row key={m.id} selected={draft.matchId === m.id} onClick={() => choose({ matchId: m.id, side: undefined }, "level")}>
                    <span className="text-4xl" aria-hidden>
                      {m.flags[0]}
                      {m.flags[1]}
                    </span>
                    <span>
                      <span className="block text-xl font-semibold leading-tight">{m.title[lang]}</span>
                      <span className="block text-chalk">
                        {teamName(m.teams[0], lang)} – {teamName(m.teams[1], lang)}, {m.place[lang]}
                      </span>
                    </span>
                  </Row>
                ))}
              </div>
              <p className="mt-6 text-dim">{t("replayOf")}</p>
            </>
          )}

          {step === "level" && (
            <>
              <h1 className="font-display text-4xl leading-none">{t("levelQ")}</h1>
              <div className="mt-6">
                {(["new", "basics"] as const).map((lv) => (
                  <Row key={lv} selected={draft.level === lv} onClick={() => choose({ level: lv }, "team")}>
                    <span>
                      <span className="block font-display text-4xl">{t(lv === "new" ? "levelNew" : "levelBasics")}</span>
                      <span className="block text-chalk">{t(lv === "new" ? "levelNewHint" : "levelBasicsHint")}</span>
                    </span>
                  </Row>
                ))}
              </div>
            </>
          )}

          {step === "team" && match && (
            <>
              <h1 className="font-display text-4xl leading-none">{t("teamQ")}</h1>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {(["A", "B"] as const).map((s, k) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => choose({ side: s }, "interest")}
                    className={`flex min-h-44 flex-col items-start justify-between rounded-md border p-4 text-left transition-colors ${draft.side === s ? "border-marigold bg-board" : "border-line hover:bg-board/60"}`}
                  >
                    <span className="text-5xl" aria-hidden>
                      {match.flags[k]}
                    </span>
                    <span>
                      <span className="block font-display text-4xl">{teamName(match.teams[k], lang)}</span>
                      <span className="block text-sm font-semibold text-dim">{t(s === "A" ? "batsFirst" : "chases")}</span>
                      {pitch && <span className="mt-1 block text-sm leading-snug text-chalk">{pitch[s]}</span>}
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => choose({ side: "A" }, "interest")} className="mt-5 text-chalk underline underline-offset-4 hover:text-plate">
                {t("pickForMe")}
              </button>
            </>
          )}

          {step === "interest" && (
            <>
              <h1 className="font-display text-4xl leading-none">{t("interestQ")}</h1>
              <p className="mt-2 text-chalk">{t("interestHint")}</p>
              <div className="mt-6 flex flex-wrap gap-2">
                {INTERESTS.map((i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => choose({ interest: draft.interest === i ? undefined : i })}
                    aria-pressed={draft.interest === i}
                    className={`rounded-full border px-4 py-2 text-lg transition-colors ${draft.interest === i ? "border-marigold bg-marigold text-pitch" : "border-line text-plate hover:bg-board"}`}
                  >
                    {INTEREST_NAMES[lang][i]}
                  </button>
                ))}
              </div>
              <div className="mt-10 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => finish(draft.interest)}
                  className="rounded-full bg-marigold px-8 py-3 font-display text-3xl text-pitch hover:brightness-105"
                >
                  {t("start")}
                </button>
                {draft.interest && (
                  <button type="button" onClick={() => finish(undefined)} className="text-chalk hover:text-plate">
                    {t("skip")}
                  </button>
                )}
              </div>
            </>
          )}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}
