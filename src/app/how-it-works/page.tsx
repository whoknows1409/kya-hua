import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import audit from "@/data/audit-report.json";
import report from "@/data/generation-report.json";
import evaluation from "@/data/model/winprob_eval.json";
import { Logo } from "@/components/Logo";
import { HelpIntro } from "@/components/help/HelpIntro";

export const metadata: Metadata = {
  title: "How Kya Hua? works",
  description: "The fan problem, how a ball becomes an explanation, where the AI is used, how it is kept honest, and how live match data would plug in.",
};

const REPO = "https://github.com/whoknows1409/kya-hua";

type Results = Record<string, { log_loss: number; brier: number; auc: number }>;

const SPLITS = [
  { key: "inning1", label: "First innings" },
  { key: "inning2", label: "Chase" },
] as const;

const PROBLEMS = [
  ["“What just happened?”", "A plain sentence for the ball that mattered, not a scorecard."],
  ["“Why does it matter?”", "What it does to the chase, the target or the chance of winning."],
  ["“Who do I root for, and how should I feel?”", "Every explanation is written from the side the viewer picked."],
];

const FEATURES = [
  ["The score, in plain words", "“153/5, 16.4 overs” becomes “South Africa need 24 runs from 20 balls to beat India’s 176.” Beginners get the sentence; others get the scoreboard."],
  ["Chance of winning, every ball", "The viewer’s team against the other, updated after each delivery, with a chart of how the match has swung."],
  ["Only the moments that matter", "The balls that moved the match become short cards: what happened, why it matters, how to feel, and a line to say out loud."],
  ["Kya hua? catch-up", "Looked away for a few overs? One tap gives a few lines on exactly what was missed."],
  ["Ask anything", "Questions are answered from the match as it stands at the current ball, never from what comes later."],
  ["Your language, your level", "English, Hindi, Marathi or Hinglish, for someone who knows almost nothing or knows the basics."],
];

type Kind = "Data" | "Code" | "Model" | "AI";
const PIPELINE: { kind: Kind; title: string; text: string }[] = [
  { kind: "Data", title: "Ball-by-ball data", text: "Every delivery of a real match, from Cricsheet." },
  { kind: "Code", title: "Match engine", text: "Score, wickets, runs needed, phase and who is batting, recomputed after each ball." },
  { kind: "Model", title: "Win-chance model", text: "A logistic model gives each team’s chance after every ball, adjusted for the ground." },
  { kind: "Code", title: "Moment picker", text: "Ranks balls by how much they moved the win chance; wickets and milestones get a boost." },
  { kind: "AI", title: "Gemini writes the cards", text: "Written ahead of time from the facts, then checked by code and by a second Gemini pass." },
];

const KIND_STYLE: Record<Kind, string> = {
  Data: "bg-white/10 text-plate",
  Code: "bg-plate text-pitch",
  Model: "bg-marigold text-pitch",
  AI: "bg-hot text-white",
};

const WHO_DOES_WHAT: [string, Kind, string, string][] = [
  ["Score, runs needed, who is batting", "Code", "A match engine that replays the ball-by-ball data", "Must be exactly right, every ball"],
  ["Chance of winning after every ball", "Model", `A logistic model built from ${(evaluation.train_matches + evaluation.test_matches).toLocaleString("en-IN")} T20 matches`, "A calibrated number, not a guess"],
  ["Which balls deserve a card", "Code", "How much each ball moved the win chance", "Consistent and explainable"],
  ["Moment cards and the pre-match briefing", "AI", "Gemini, written offline in 4 languages × 2 levels, then checked", "Reviewed before anyone sees it, and free at view time"],
  ["Kya hua? catch-up, Ask, new lines to say", "AI", "Gemini Flash-Lite, live, given only the facts up to the current ball", "Personal and on demand"],
  ["Catching mistakes", "Code", "Number, spoiler and script checks, plus a Gemini judge", "Errors are stopped before they ship"],
];

const HONEST = [
  ["Facts stop at the current ball", "The AI is never given the result, so it can’t spoil it, even for a final it may remember. A test walks every moment of both matches and proves the facts never contain the result."],
  ["Every number is checked", "Any number in a card that isn’t in its facts sends the card back to be rewritten, with the problem explained."],
  ["Spoiler and language checks", "Hindi and Marathi must be in Devanagari and read naturally, Hinglish must be in Roman letters, and giveaway phrases are caught in all four languages."],
  ["A second model as judge", "Gemini checks each card against its facts for unsupported claims, spoilers and the wrong language. Problems go back for a rewrite, up to three times."],
  ["Hand-checked context", "Cricsheet is missing two of the 2024 World Cup matches, so tournament stats for the final are hand-checked facts, and the code says so."],
  ["Built to keep working", "Cards are written in advance, so the replay never waits on the AI. Live answers are rate-limited and cached, switch to a backup model when the first is busy, and fall back to the saved cards if the AI is unavailable."],
];

// From each vendor's own pages, December 2026.
const PROVIDERS = [
  {
    name: "Sportmonks Cricket API",
    url: "https://www.sportmonks.com/cricket-api/",
    live: "Yes: each delivery with the over, bowler, batter, runs and wicket",
    delivery: "REST, polled (2,000 calls an hour on every plan)",
    price: "From €29 a month (26 leagues), 14-day trial",
  },
  {
    name: "Entity Sport",
    url: "https://www.entitysport.com/cricket-api/",
    live: "Yes: ball-by-ball commentary, IPL and ICC events",
    delivery: "REST, with WebSocket push for live match events",
    price: "From $150 a month; commentary plans from $250",
  },
  {
    name: "CricketData.org (CricAPI)",
    url: "https://cricketdata.org/",
    live: "Ball-by-ball listed, but free data is “a few minutes behind real-time”",
    delivery: "REST, polled",
    price: "Free for 100 calls a day; paid from $5.99 a month",
  },
];

function pct(v: number) {
  return `${Math.round(v * 100)}%`;
}

interface Audit {
  model: string;
  audited: number;
  clean: number;
}

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-16 scroll-mt-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-marigold">{eyebrow}</p>
      <h2 id={id} className="caps mt-1 font-display text-4xl font-semibold leading-[0.95] sm:text-5xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

function KindTag({ kind }: { kind: Kind }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${KIND_STYLE[kind]}`}>{kind}</span>;
}

export default function HowItWorks() {
  const auditDone = "audited" in audit ? (audit as unknown as Audit) : null;
  const gen = report as { status: string; cards?: number; briefings?: number; variants?: number };
  const matches = evaluation.train_matches + evaluation.test_matches;
  const stats = [
    [matches.toLocaleString("en-IN"), "T20 matches used to build and test the win-chance model"],
    ...(gen.status === "done" && gen.cards ? [[String(gen.cards), `moment cards written and checked, across ${gen.variants} language and level versions`]] : []),
    ["4 × 2", "languages × levels: English, Hindi, Marathi, Hinglish; new or knows the basics"],
    ["0", "balls ahead: the AI only ever sees the match up to the current ball"],
  ];
  const calibration = evaluation.inning2.calibration.filter((_, k) => k % 3 === 1);

  return (
    <div className="min-h-dvh bg-pitch bg-[radial-gradient(80%_40%_at_0%_0%,#5a0a0e_0%,#140708_70%)]">
      <div className="mx-auto max-w-4xl px-5 pb-24 pt-8 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="caps inline-flex items-center gap-2.5 font-display text-3xl font-semibold text-plate sm:text-4xl">
            <Logo size={34} />
            Kya Hua?
          </Link>
          <nav aria-label="Page links" className="flex items-center gap-2 text-sm">
            <a href={REPO} className="glass inline-flex min-h-10 items-center rounded-full px-4 text-plate hover:bg-white/20">
              Source on GitHub
            </a>
            <Link href="/" className="inline-flex min-h-10 items-center rounded-full bg-plate px-4 font-semibold text-hot hover:brightness-95">
              Try the app
            </Link>
          </nav>
        </header>

        {/* hero */}
        <div className="card-score relative mt-8 overflow-hidden rounded-[28px] px-6 pb-8 pt-7 sm:px-10">
          <h1 className="caps font-display text-5xl font-semibold leading-[0.9] sm:text-7xl">How Kya Hua? works</h1>
          <p className="mt-4 max-w-2xl text-lg leading-snug text-white sm:text-xl">
            A second-screen companion for the person on the couch who doesn’t follow cricket closely. Code works out the facts, a
            trained model works out the chance of winning, and Gemini turns them into a few plain sentences, in the viewer’s language.
          </p>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([value, label]) => (
            <li key={label} className="rounded-[22px] bg-board p-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
              <p className="font-display text-4xl font-semibold leading-none text-plate">{value}</p>
              <p className="mt-2 text-sm leading-snug text-chalk">{label}</p>
            </li>
          ))}
        </ul>

        {/* how to use it, in the viewer's language */}
        <Suspense fallback={null}>
          <HelpIntro />
        </Suspense>

        <Section id="problem" eyebrow="The fan problem" title="One fan, one friend, one couch">
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-plate">
            Big matches are watched together, and usually only one person on the couch really follows cricket. The occasional fan next
            to them keeps asking <em>“kya hua?”</em>, and the fan keeps missing balls to explain. What the occasional fan lacks isn’t the
            rules, which they can look up. It’s the stakes and the story.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {PROBLEMS.map(([q, a]) => (
              <li key={q} className="rounded-[22px] bg-board p-5">
                <p className="font-display text-2xl font-semibold leading-tight text-plate">{q}</p>
                <p className="mt-2 leading-snug text-chalk">{a}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="features" eyebrow="What the viewer gets" title="Explained as it happens">
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {FEATURES.map(([title, text], k) => (
              <li key={title} className={`rounded-[22px] p-5 ${k === 2 ? "card-score" : "bg-board"}`}>
                <h3 className="font-display text-2xl font-semibold leading-tight text-plate">{title}</h3>
                <p className={`mt-2 leading-snug ${k === 2 ? "text-white" : "text-chalk"}`}>{text}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="pipeline" eyebrow="Under the hood" title="From a ball to an explanation">
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-chalk">
            Language models are good at explaining and bad at arithmetic, so the AI never does the counting. Each step below is labelled
            with what does the work.
          </p>
          <ol className="mt-6 grid gap-3 lg:grid-cols-5">
            {PIPELINE.map((step, k) => (
              <li key={step.title} className="relative rounded-[22px] bg-board p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-white/10 font-display text-lg font-semibold text-plate" aria-hidden>
                    {k + 1}
                  </span>
                  <KindTag kind={step.kind} />
                </div>
                <h3 className="mt-3 font-display text-xl font-semibold leading-tight text-plate">{step.title}</h3>
                <p className="mt-1 text-sm leading-snug text-chalk">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="card-deep mt-3 rounded-[22px] p-5">
            <div className="flex flex-wrap items-center gap-2">
              <KindTag kind="AI" />
              <h3 className="font-display text-xl font-semibold leading-tight text-plate">And live, when the viewer asks</h3>
            </div>
            <p className="mt-2 leading-snug text-white/90">
              <strong className="text-white">Kya hua?</strong> and <strong className="text-white">Ask</strong> send the facts up to the
              current ball to Gemini Flash-Lite, which streams back a short answer in the viewer’s language. Repeated catch-ups and first
              questions are cached for a week, and if the AI is unavailable the app answers from the saved cards instead.
            </p>
          </div>
        </Section>

        <Section id="who" eyebrow="Responsibilities" title="Where the AI works, and where it doesn’t">
          {/* wide tables scroll sideways on phones: focusable, so the keyboard can scroll them too */}
          <div className="mt-6 overflow-x-auto rounded-[22px] bg-board" tabIndex={0} role="region" aria-label="Who does what">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/10 text-sm text-chalk">
                  <th className="px-5 py-3 font-semibold">Job</th>
                  <th className="py-3 pr-4 font-semibold">Done by</th>
                  <th className="py-3 pr-5 font-semibold">Why</th>
                </tr>
              </thead>
              <tbody>
                {WHO_DOES_WHAT.map(([job, kind, by, why]) => (
                  <tr key={job} className="border-b border-white/10 align-top last:border-b-0">
                    <td className="px-5 py-3 font-semibold text-plate">{job}</td>
                    <td className="py-3 pr-4 text-plate">
                      <KindTag kind={kind} />
                      <span className="mt-1 block text-sm leading-snug">{by}</span>
                    </td>
                    <td className="py-3 pr-5 text-sm leading-snug text-chalk">{why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="model" eyebrow="The numbers" title="The win-chance model">
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-chalk">
            Trained on {evaluation.train_matches.toLocaleString("en-IN")} men’s T20 matches before {evaluation.split_date} (internationals,
            IPL, BBL, PSL, CPL, SA20, T20 Blast) and tested on the {evaluation.test_matches.toLocaleString("en-IN")} played after. It adjusts
            for conditions with a <em>par score</em>: the expected first-innings total, estimated only from earlier matches at the same
            ground and in the same competition. That is why 119 all out on New York’s difficult pitch comes out close to a coin toss rather
            than a lost cause.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-3">
            {calibration.map((c) => (
              <li key={c.bin} className="rounded-[22px] bg-board p-4">
                <p className="text-sm text-chalk">When the model said</p>
                <p className="font-display text-4xl font-semibold leading-none text-plate">{pct(c.predicted)}</p>
                <p className="mt-1 text-sm text-chalk">
                  the chasing team won <strong className="text-marigold">{pct(c.actual)}</strong> of the time
                </p>
              </li>
            ))}
          </ul>
          {SPLITS.map(({ key, label }) => {
            const results = evaluation[key].results as Results;
            return (
              <div key={key} className="mt-5 overflow-x-auto rounded-[22px] bg-board p-5" tabIndex={0} role="region" aria-label={`${label} results`}>
                <h3 className="font-display text-2xl font-semibold text-plate">{label}: test results</h3>
                <table className="mt-2 w-full min-w-[520px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-white/10 text-sm text-chalk">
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
                        <tr key={name} className={`border-b border-white/10 last:border-b-0 ${chosen ? "font-semibold text-marigold" : "text-plate"}`}>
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
            A gradient-boosted model was tried and did worse on later seasons, so the simpler, portable model runs in the app. The same
            coefficients run in Python and TypeScript, and a test checks they agree to 6 decimal places.
          </p>
        </Section>

        <Section id="honest" eyebrow="Trust" title="Keeping the AI honest">
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {HONEST.map(([title, text]) => (
              <li key={title} className="rounded-[22px] bg-board p-5">
                <h3 className="flex items-center gap-2 font-display text-2xl font-semibold leading-tight text-plate">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-mint text-sm text-pitch" aria-hidden>
                    ✓
                  </span>
                  {title}
                </h3>
                <p className="mt-2 leading-snug text-chalk">{text}</p>
              </li>
            ))}
          </ul>
          {gen.status === "done" && gen.cards ? (
            <p className="mt-4 rounded-[22px] bg-board px-5 py-4 text-plate">
              Card library: {gen.cards} moment cards and {gen.briefings} briefings, each written, checked and judged, across {gen.variants}{" "}
              language and level versions.
            </p>
          ) : null}
          {auditDone ? (
            <p className="mt-3 rounded-[22px] bg-board px-5 py-4 text-plate">
              Independent audit: a different, stronger model ({auditDone.model}) re-checked {auditDone.audited} randomly chosen cards against
              their facts. {auditDone.clean} of {auditDone.audited} had no problems.
            </p>
          ) : null}
        </Section>

        <Section id="live" eyebrow="What comes next" title="From replay to live matches">
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-plate">
            The demo replays the real 2024 T20 World Cup final ball by ball, so it can be tried at any time, not only while a match is on.
            The same app can follow a live match: the engine already reads one delivery at a time, and everything after it, from the win
            chance to the AI’s facts, already works ball by ball and never looks ahead.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[22px] bg-board p-5">
              <h3 className="font-display text-2xl font-semibold text-plate">What stays the same</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 leading-snug text-chalk">
                <li>The match engine, win-chance model and moment picker</li>
                <li>The number, spoiler and language checks</li>
                <li>Kya hua? and Ask, which are already live AI calls</li>
              </ul>
            </div>
            <div className="rounded-[22px] bg-board p-5">
              <h3 className="font-display text-2xl font-semibold text-plate">What changes</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 leading-snug text-chalk">
                <li>A small adapter turns the provider’s deliveries into the engine’s format</li>
                <li>The server polls the feed (or listens for pushes) every few seconds</li>
                <li>Cards are written within seconds of a big moment, with the same checks, and shared by every viewer of the same language and level</li>
              </ul>
            </div>
          </div>

          <div className="card-score mt-3 rounded-[22px] p-5">
            <h3 className="font-display text-2xl font-semibold">Does live data add value? Yes, it is the step from demo to product</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 leading-snug text-white">
              <li>It works during the match people are actually watching, which is when the question “kya hua?” gets asked.</li>
              <li>“Look up now” nudges fire on real balls, while it still matters to look at the TV.</li>
              <li>The catch-up covers the balls the viewer really missed, not a replay they chose to skip.</li>
              <li>A platform that already has a licensed live feed could plug it in directly, with no third-party cost.</li>
            </ul>
          </div>

          <h3 className="mt-8 font-display text-2xl font-semibold text-plate">Live cricket data providers</h3>
          <p className="mt-1 text-sm text-chalk">As stated on each provider’s own site in December 2026. Check current terms before choosing.</p>
          {/* phones: one card per provider; wider screens: the table */}
          <ul className="mt-3 space-y-3 sm:hidden">
            {PROVIDERS.map((p) => (
              <li key={p.name} className="rounded-[22px] bg-board p-5 text-sm">
                <a href={p.url} className="font-display text-xl font-semibold text-plate underline underline-offset-4">
                  {p.name}
                </a>
                <dl className="mt-2 space-y-1.5 leading-snug">
                  <div>
                    <dt className="font-semibold text-plate">Live ball by ball</dt>
                    <dd className="text-chalk">{p.live}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-plate">Delivery</dt>
                    <dd className="text-chalk">{p.delivery}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-plate">Price</dt>
                    <dd className="text-chalk">{p.price}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="mt-3 hidden overflow-x-auto rounded-[22px] bg-board sm:block" tabIndex={0} role="region" aria-label="Live cricket data providers">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/10 text-sm text-chalk">
                  <th className="px-5 py-3 font-semibold">Provider</th>
                  <th className="py-3 pr-4 font-semibold">Live ball by ball</th>
                  <th className="py-3 pr-4 font-semibold">Delivery</th>
                  <th className="py-3 pr-5 font-semibold">Price</th>
                </tr>
              </thead>
              <tbody>
                {PROVIDERS.map((p) => (
                  <tr key={p.name} className="border-b border-white/10 align-top text-sm last:border-b-0">
                    <td className="px-5 py-3">
                      <a href={p.url} className="font-semibold text-plate underline underline-offset-4">
                        {p.name}
                      </a>
                    </td>
                    <td className="py-3 pr-4 leading-snug text-plate">{p.live}</td>
                    <td className="py-3 pr-4 leading-snug text-chalk">{p.delivery}</td>
                    <td className="py-3 pr-5 leading-snug text-chalk">{p.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 leading-relaxed text-chalk">
            <strong className="text-plate">For a pilot:</strong> Sportmonks, because each delivery record (over, bowler, batter, runs,
            wicket) maps almost directly onto the engine, it is affordable to start, and there is a free trial. Entity Sport suits a larger
            rollout that needs push updates. CricketData.org is fine for prototyping, but its free data is minutes behind, too late for
            “look up now”.
          </p>
        </Section>

        <Section id="built" eyebrow="Credits" title="Built with">
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            <li className="rounded-[22px] bg-board p-5 text-plate">
              <strong>Data:</strong> ball-by-ball match data from{" "}
              <a href="https://cricsheet.org" className="underline underline-offset-4">
                Cricsheet
              </a>{" "}
              (Open Data Commons Attribution License).
            </li>
            <li className="rounded-[22px] bg-board p-5 text-plate">
              <strong>AI in the product:</strong> Google Gemini 3.5 Flash writes and judges the cards; Gemini Flash-Lite answers live.
            </li>
            <li className="rounded-[22px] bg-board p-5 text-plate">
              <strong>AI used to build it:</strong> Claude Code and OpenAI Codex assisted development.
            </li>
            <li className="rounded-[22px] bg-board p-5 text-plate">
              <strong>Stack:</strong> Next.js, React, TypeScript, Tailwind CSS, Python with scikit-learn, Upstash Redis, Vercel.
            </li>
          </ul>
        </Section>

        <div className="mt-14 flex flex-wrap items-center gap-3">
          <Link href="/" className="caps inline-flex h-14 items-center rounded-full bg-plate px-6 font-display text-3xl font-semibold text-hot">
            <span className="inline-block translate-y-[0.06em]">Try it</span>
          </Link>
          <a href={REPO} className="glass inline-flex h-14 items-center rounded-full px-6 text-plate hover:bg-white/20">
            Read the code on GitHub
          </a>
        </div>
      </div>
    </div>
  );
}
