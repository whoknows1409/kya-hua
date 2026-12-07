<div align="center">

<img src="src/app/icon.svg" width="88" alt="" />

# Kya Hua?

**Live cricket, explained for the friend on the couch.**

A second-screen companion that tells the occasional fan what just happened, why it matters and how to feel,<br/>
in English, Hindi, Marathi or Hinglish, at their level, from their team's side.

[![Live demo](https://img.shields.io/badge/▶_Live_demo-kya--hua--alpha.vercel.app-d91f26?style=for-the-badge)](https://kya-hua-alpha.vercel.app)

[![CI](https://github.com/whoknows1409/kya-hua/actions/workflows/ci.yml/badge.svg)](https://github.com/whoknows1409/kya-hua/actions/workflows/ci.yml) ![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white) ![Gemini](https://img.shields.io/badge/AI-Google_Gemini-8e0f16) ![License: MIT](https://img.shields.io/badge/license-MIT-2a0c0e)

</div>

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/1-setup.webp" width="200" alt="Language step: pick English, Hindi, Marathi or Hinglish" /><br/><sub>Pick a language</sub></td>
    <td align="center"><img src="docs/screenshots/2-watch.webp" width="200" alt="Scoreboard with the chance of winning, and a big-moment card" /><br/><sub>Score and chance of winning</sub></td>
    <td align="center"><img src="docs/screenshots/3-moment.webp" width="200" alt="A moment card: what happened, why it matters, how to feel, a line to say" /><br/><sub>A big moment, explained</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/4-catchup.webp" width="200" alt="Kya hua? catch-up: a live AI summary of what was missed" /><br/><sub>“Kya hua?” catch-up (live AI)</sub></td>
    <td align="center"><img src="docs/screenshots/5-hindi.webp" width="200" alt="The same moment in Hindi, for a beginner" /><br/><sub>In Hindi, for a beginner</sub></td>
    <td align="center"><img src="docs/screenshots/6-result.webp" width="200" alt="Full-time result card" /><br/><sub>Full time</sub></td>
  </tr>
</table>

## Try it in a minute

1. Open **[kya-hua-alpha.vercel.app](https://kya-hua-alpha.vercel.app)** on a phone or a laptop.
2. Pick a language, the 2024 T20 World Cup final, how much cricket you know, and a side.
3. Tap **Try the final 5 overs** to go straight to the drama.
4. Tap **Kya hua?** for a catch-up, or **Ask** anything about the match.

The demo replays the real final ball by ball, so it works at any time, not only during a live match. [From replay to live](#from-replay-to-live-matches) explains how it would follow a live match.

## The fan problem

Big matches are watched together, and usually only one person on the couch really follows cricket. The occasional fan next to them keeps asking *“kya hua?”*: what happened, why is everyone tense, who should I care about? The fan keeps missing balls to explain. What the occasional fan lacks isn't the rules, which they can look up. It's the stakes and the story.

## What it does

| Feature | For the viewer |
|---|---|
| **Four-step setup** | Language, match, how much cricket you know (*almost nothing* or *the basics*) and a side. The team step says why you might back each one. |
| **Pre-match briefing** | What's at stake, plus 3–4 players worth caring about, introduced like characters. |
| **Scoreboard in plain words** | Beginners get *“South Africa need 24 runs from 20 balls to beat India's 176”*; others get the classic score. |
| **Chance of winning** | Your team's chance after every ball, the mood in one phrase, and a chart of how the match has swung. |
| **Big-moment cards** | Only the balls that changed the match: what happened, why it matters, how to feel, and a line to say out loud. |
| **Kya hua?** | Looked away? One tap gives a few lines on exactly what you missed. |
| **Ask anything** | Answered from the match as it stands at the current ball, in your language, never spoiling what comes next. |
| **Look up!** | When the match swings, the app tells you to look at the TV (and buzzes on phones that support it). |
| **Share with your couch** | A link or QR code that opens the same match at the same moment. |

It works on phones (one column) and laptops (scoreboard on the left, explanations on the right), with a first-run guide that can be reopened from the menu.

## How the AI is used

Language models are good at explaining and bad at arithmetic, so the work is split: **code** works out the facts, a **trained model** works out the chance of winning, and **Gemini** turns them into words.

```mermaid
flowchart TB
    subgraph FACTS ["1 · The facts, ball by ball"]
        direction LR
        A[Cricsheet<br/>ball-by-ball data]:::data --> B[Match engine<br/>score, runs needed, phase]:::code
        B --> C[Win-chance model<br/>logistic, ground-adjusted]:::model
        C --> D[Moment picker<br/>balls that moved the match]:::code
    end
    subgraph AHEAD ["2 · Written ahead of time"]
        direction LR
        E[Gemini 3.5 Flash<br/>cards × 4 languages × 2 levels]:::ai --> F{Checks: numbers,<br/>spoilers, script<br/>+ Gemini judge}:::code
        F -- fail, with feedback --> E
        F -- pass --> G[(Card library)]
    end
    subgraph LIVE ["3 · Live, when the viewer asks"]
        direction LR
        H[The app]:::app -- Kya hua? / Ask --> I[Gemini Flash-Lite<br/>facts up to the current ball]:::ai
        I -- streamed answer --> H
    end
    D --> E
    G --> H
    classDef data fill:#3a1215,stroke:#c9958b,color:#fff6f2
    classDef code fill:#fff6f2,stroke:#fff6f2,color:#140708
    classDef model fill:#ffc53d,stroke:#ffc53d,color:#140708
    classDef ai fill:#d91f26,stroke:#d91f26,color:#ffffff
    classDef app fill:#2a0c0e,stroke:#fff6f2,color:#fff6f2
```

- **No spoilers, by construction.** Every prompt gets facts only up to the current ball, so the model can't give away a result, even one it remembers. A test walks every moment of both matches to prove the facts never contain the result.
- **Quality gates.** Each card passes deterministic checks (every number must be in its facts; Hindi and Marathi in Devanagari, Hinglish in Roman letters; no giveaway phrases in any of the four languages) and a second Gemini pass that judges it against its facts. Failures go back for a rewrite with the problem explained ([`scripts/generate-cards.ts`](scripts/generate-cards.ts)).
- **Pre-written where it can be, live where it must be.** The 405 moment cards and 14 briefings are written and checked ahead of time, so the replay never waits on the AI. *Kya hua?*, *Ask* and new lines to say are live, streamed, rate-limited and cached, with a backup model, and fall back to the saved cards if the AI is unavailable.

### The win-chance model

Logistic models for each innings, trained on **4,584** men's T20 matches before July 2023 and tested on the **2,762** played after. A conditions-aware *par score*, estimated only from earlier matches at the same ground, is why 119 all out on New York's difficult pitch reads as close to a coin toss.

| Held-out test set (lower log loss is better) | First innings | Chase |
|---|---|---|
| Always predict the average | 0.693 | 0.693 |
| Logistic, no ground adjustment | 0.604 | 0.375 |
| Gradient boosting (reference) | 0.609 | 0.366 |
| **Logistic with par score (in the app)** | **0.582** | **0.347** |

Chase AUC is 0.924. The same coefficients run in Python and TypeScript, and a test checks they agree to 6 decimal places. Full report: [`pipeline/out/winprob_report.md`](pipeline/out/winprob_report.md).

## Quality

- **Tests in CI on every push:** typecheck, lint, 27 unit tests (engine against real scorecards, model parity, spoiler safety, the AI checks) and 25 Playwright end-to-end tests across phone, tablet and laptop sizes.
- **Accessibility:** axe reported 0 WCAG 2.1 AA violations across 19 screens, and a pixel-level check confirmed every piece of text on the red gradients meets contrast. Full keyboard support in dialogs, reduced motion respected, and correct language tags for Hindi, Marathi and Hinglish.
- **Works without AI:** if the AI is unavailable, catch-ups and answers come from the pre-written cards, with the current numbers.

<p align="center"><img src="docs/screenshots/7-laptop.webp" width="800" alt="Laptop layout: controls, scoreboard and the match chart on the left, explanations on the right" /></p>

## From replay to live matches

The engine already reads one delivery at a time, and everything after it, from the win chance to the AI's facts, works ball by ball and never looks ahead. Following a live match needs a small adapter from a live feed to the engine's format; the model, checks and live AI stay the same. It is the step from demo to product: *Look up!* nudges would fire on real balls, and the catch-up would cover balls the viewer actually missed.

Providers with live ball-by-ball data include [Sportmonks](https://www.sportmonks.com/cricket-api/) (per-delivery records, from €29 a month), [Entity Sport](https://www.entitysport.com/cricket-api/) (with WebSocket push) and [CricketData.org](https://cricketdata.org/) (a free tier, but minutes behind). The app's [How it works](https://kya-hua-alpha.vercel.app/how-it-works) page compares them.

## Project structure

```
src/
  app/                 pages, API routes (ask, catchup, line), icons, share image
  components/          setup flow, the watch screen (companion/), help page
  lib/cricket/         match engine, moment picker, win-chance model (TypeScript)
  lib/ai/              Gemini client, prompts, fact builders, quality checks
  lib/content/         card schema, offline fallbacks
  lib/i18n/            English, Hindi, Marathi and Hinglish interface copy
  lib/server/          rate limits, cache, request validation
scripts/               card generation, audit, match data build
pipeline/              Python: dataset build and win-chance model training
data/                  Cricsheet match files and hand-checked context
public/cards/          the pre-written, checked AI cards
e2e/                   Playwright end-to-end tests
```

## Run it locally

Requires Node 24+ (`nvm use`).

```bash
npm install
npm run dev            # http://localhost:3000
```

The app works without any key: live features fall back to the pre-written cards. To turn on live AI, create `.env.local`:

```bash
GEMINI_API_KEY=...
# optional model overrides (defaults: gemini-3.5-flash offline;
# gemini-3.5-flash-lite live, gemini-3.1-flash-lite as backup)
GEMINI_GEN_MODEL=...
GEMINI_JUDGE_MODEL=...
GEMINI_LIVE_MODEL=...
GEMINI_LIVE_FALLBACK_MODEL=...
# optional: shared rate limits and cache across server instances
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

```bash
npm run gemini:check                                              # lists models, tests each configured one
npm run cards -- --match 1415755 --lang en --level new --limit 5  # a small sample first
npm run cards                                                     # everything (resumable)
```

<details>
<summary>Rebuild the data and the model</summary>

```bash
cd pipeline && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
# download Cricsheet JSON zips (t20s_male, ipl, bbl, psl, cpl, ntb, sat) into pipeline/data/raw/<name>/ and unzip
.venv/bin/python -I scripts/build_dataset.py data/processed/balls.csv.gz data/raw/*
.venv/bin/python -I scripts/train_winprob.py data/processed/balls.csv.gz out 1415755 1415719
cd .. && npm run data:model && npm run data:matches
```
</details>

```bash
npm test          # unit tests
npm run test:e2e  # end-to-end tests against a production build
```

## Credits

- Ball-by-ball data from [Cricsheet](https://cricsheet.org), under the Open Data Commons Attribution License. Facts about the demo matches that aren't in the data are hand-checked, in `data/curated/`.
- AI in the product: Google Gemini. AI used to build it: Claude Code and OpenAI Codex.
- Built with Next.js, React, TypeScript, Tailwind CSS, Motion, Zod, Python and scikit-learn, deployed on Vercel.
- Code under the [MIT License](LICENSE); the Cricsheet data keeps its own license.
