import type { Metadata } from "next";
import Link from "next/link";
import audit from "@/data/audit-report.json";
import report from "@/data/generation-report.json";
import evaluation from "@/data/model/winprob_eval.json";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { HelpIntro } from "@/components/help/HelpIntro";

export const metadata: Metadata = {
  title: "How Kya Hua? works",
  description: "Where the AI does the work, where it doesn't, and how it is kept honest.",
};

type Results = Record<string, { log_loss: number; brier: number; auc: number }>;

const SPLITS = [
  { key: "inning1", label: "First innings" },
  { key: "inning2", label: "Chase" },
] as const;

const WHO_DOES_WHAT = [
  ["Score, runs needed, who is batting", "Code: a match engine that replays Cricsheet ball-by-ball data", "Must be exactly right, every ball"],
  ["Chance of winning after every ball", "A logistic model built from 7,346 T20 matches: trained on the older ones, tested on the newer ones", "A calibrated number, not a guess"],
  ["Which balls deserve a card", "Code, using how much each ball moved the win chance", "Consistent and explainable"],
  ["Moment cards and pre-match briefing", "Gemini, written offline in 4 languages × 2 levels, then checked", "Quality is reviewed before anyone sees it, and it costs nothing at view time"],
  ["Kya hua? catch-up, Ask anything, new lines", "Gemini, live, given only the facts up to the current ball", "Personal and on demand"],
  ["Catching mistakes", "Code checks numbers, spoilers and script; a second Gemini call judges facts", "Errors are stopped before they ship"],
];

function pct(v: number) {
  return `${Math.round(v * 100)}%`;
}

interface Audit {
  model: string;
  audited: number;
  clean: number;
}

export default function HowItWorks() {
  const auditDone = "audited" in audit ? (audit as unknown as Audit) : null;
  const gen = report as { status: string; cards?: number; briefings?: number; variants?: number };
  return (
    <div className="min-h-dvh bg-pitch">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <Link href="/" className="caps inline-flex items-center gap-2.5 font-display text-4xl font-semibold text-plate">
          <Logo size={36} />
          Kya Hua?
        </Link>
        {/* how to use it first, in the viewer's language; the method follows */}
        <Suspense fallback={null}>
          <HelpIntro />
        </Suspense>
        <h1 className="caps mt-12 font-display text-6xl font-semibold leading-[0.9]">How it works</h1>
        <p className="mt-5 text-xl leading-relaxed text-plate">
          When a big match is on, one person on the couch usually follows cricket and the person next to them doesn&apos;t.
          The occasional fan keeps asking &ldquo;kya hua?&rdquo;, and the fan keeps missing balls to explain. What the
          occasional fan lacks isn&apos;t the rules, which they can look up. It&apos;s the stakes and the story: why this
          moment matters, who to care about, and how to feel. Kya Hua? gives them that, in English, Hindi, Marathi or
          Hinglish, at their level, from their team&apos;s side.
        </p>

        <h2 className="caps mt-14 font-display text-4xl font-semibold">Where the AI works, and where it doesn&apos;t</h2>
        <p className="mt-3 text-lg text-chalk">
          Language models are good at explaining and bad at arithmetic. So code works out the facts, a trained model gives
          the win chance, and Gemini turns those facts into words for one person.
        </p>
        {/* wide tables scroll sideways on phones: focusable, so the keyboard can scroll them too */}
        <div className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label="Who does what">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-chalk">
                <th className="py-2 pr-4 font-semibold">Job</th>
                <th className="py-2 pr-4 font-semibold">Done by</th>
                <th className="py-2 font-semibold">Why</th>
              </tr>
            </thead>
            <tbody>
              {WHO_DOES_WHAT.map(([job, by, why]) => (
                <tr key={job} className="border-b border-line align-top">
                  <td className="py-3 pr-4 font-semibold text-plate">{job}</td>
                  <td className="py-3 pr-4 text-plate">{by}</td>
                  <td className="py-3 text-chalk">{why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="caps mt-14 font-display text-4xl font-semibold">The win-chance model</h2>
        <p className="mt-3 text-lg leading-relaxed text-chalk">
          Trained on {evaluation.train_matches.toLocaleString("en-IN")} men&apos;s T20 matches before {evaluation.split_date}{" "}
          (internationals, IPL, BBL, PSL, CPL, SA20, T20 Blast) and tested on the {evaluation.test_matches.toLocaleString("en-IN")} played
          after. It adjusts for conditions with a <em>par score</em>: the expected first-innings total, estimated only from
          matches played <em>before</em> the one being predicted, at the same ground and in the same competition. That is
          why 119 all out on New York&apos;s difficult pitch comes out close to a coin toss rather than a lost cause.
        </p>
        {SPLITS.map(({ key, label }) => {
          const results = evaluation[key].results as Results;
          return (
            <div key={key} className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
              <h3 className="font-display text-2xl text-plate">{label}</h3>
              <table className="mt-2 w-full min-w-[520px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line text-chalk">
                    <th className="py-2 pr-4 font-semibold">Model (lower log loss is better)</th>
                    <th className="py-2 pr-4 font-semibold">Log loss</th>
                    <th className="py-2 pr-4 font-semibold">Brier</th>
                    <th className="py-2 font-semibold">AUC</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(results).map(([name, r]) => {
                    const chosen = name === evaluation[key].chosen;
                    return (
                      <tr key={name} className={`border-b border-line ${chosen ? "text-marigold" : "text-plate"}`}>
                        <td className="py-2 pr-4">
                          {name}
                          {chosen && " (used in the app)"}
                        </td>
                        <td className="py-2 pr-4 tabular-nums">{r.log_loss}</td>
                        <td className="py-2 pr-4 tabular-nums">{r.brier}</td>
                        <td className="py-2 tabular-nums">{r.auc}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
        <p className="mt-4 text-chalk">
          Calibration on the chase test set: when the model says{" "}
          {evaluation.inning2.calibration
            .filter((_, k) => k % 3 === 1)
            .map((c) => `${pct(c.predicted)}, the chasing team won ${pct(c.actual)} of the time`)
            .join("; ")}
          . A gradient-boosted model was tried and did worse on later seasons, so the simpler, portable model runs in the app.
          The same coefficients run in Python and TypeScript, and a test checks they agree to 6 decimal places.
        </p>

        <h2 className="caps mt-14 font-display text-4xl font-semibold">Keeping the AI honest</h2>
        <ul className="mt-4 space-y-3 text-lg leading-relaxed text-plate">
          <li>
            <strong>Facts only up to the current ball.</strong> The model is never given the result, so it can&apos;t spoil
            it, even for a final it may remember. Tests run every moment of both matches to prove the facts never contain the
            result.
          </li>
          <li>
            <strong>Every number is checked.</strong> Any number in a card that isn&apos;t in the facts sends the card back
            to be rewritten, with the problem explained.
          </li>
          <li>
            <strong>Spoiler and language checks.</strong> Hindi and Marathi must be in Devanagari and read like Hindi or
            Marathi, Hinglish must be in Roman letters, and phrases that give away the result are caught in all four
            languages.
          </li>
          <li>
            <strong>A second model as judge.</strong> Gemini checks each card against its facts for unsupported claims,
            spoilers and wrong language. Problems are fed back for a rewrite, up to 3 times.
          </li>
          <li>
            <strong>Hand-checked context.</strong> Cricsheet is missing two of the 2024 World Cup matches, so
            tournament stats for the final are hand-checked facts rather than computed ones, and the code says so.
          </li>
          <li>
            <strong>It never breaks.</strong> Cards are written ahead of time, so the replay never waits on the AI. Live
            answers are rate-limited and cached, switch to a backup model if the first is busy, and fall back to the
            feed if the AI is down.
          </li>
        </ul>
        {gen.status === "done" && gen.cards ? (
          <p className="mt-5 rounded-md border border-line bg-board px-4 py-3 text-plate">
            Card library: {gen.cards} moment cards and {gen.briefings} briefings, each written, checked and judged, across{" "}
            {gen.variants} language and level versions.
          </p>
        ) : null}
        {auditDone ? (
          <p className="mt-3 rounded-md border border-line bg-board px-4 py-3 text-plate">
            Independent audit: a different, stronger model ({auditDone.model}) re-checked {auditDone.audited} randomly chosen
            cards against their facts. {auditDone.clean} of {auditDone.audited} had no problems.
          </p>
        ) : null}

        <h2 className="caps mt-14 font-display text-4xl font-semibold">Built with</h2>
        <ul className="mt-4 space-y-2 text-lg text-plate">
          <li>
            <strong>Data:</strong> ball-by-ball match data from{" "}
            <a href="https://cricsheet.org" className="underline underline-offset-4">
              Cricsheet
            </a>{" "}
            (Open Data Commons Attribution License).
          </li>
          <li>
            <strong>AI in the product:</strong> Google Gemini, for writing cards, judging them, and live answers.
          </li>
          <li>
            <strong>AI used to build it:</strong> Claude Code as a coding agent.
          </li>
          <li>
            <strong>Stack:</strong> Next.js, React, TypeScript, Tailwind CSS, Python with scikit-learn, Vercel.
          </li>
        </ul>

        <Link href="/" className="caps mt-14 inline-flex h-14 items-center rounded-full bg-plate px-6 font-display text-3xl font-semibold text-hot">
          <span className="inline-block translate-y-[0.06em]">Try it</span>
        </Link>
      </div>
    </div>
  );
}
