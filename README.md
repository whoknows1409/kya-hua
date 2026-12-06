# Kya Hua?

A second-screen companion for the occasional cricket fan who is watching a big match with a real fan.

When a big match is on, one person on the couch usually follows cricket and the person next to them doesn't. The occasional fan keeps asking *"kya hua?"* and the fan keeps missing balls to explain. What the occasional fan lacks isn't the rules. It's the stakes and the story: why this moment matters, who to care about, and how to feel. Kya Hua? gives them that, as the match happens, in English, Hindi, Marathi or Hinglish, at their level, from their team's side.

## What it does

- **Three-tap setup:** language, match, how much cricket you know, your team. The team step says why you might back each side.
- **Pre-match briefing:** what's at stake, and 3–4 players to care about, introduced like characters.
- **Moment feed:** only the balls that matter, each explaining what happened, why it matters and how to feel.
- **Tug-of-war meter:** your team's real chance of winning, as a rope both teams are pulling.
- **Kya hua? button:** one tap tells you what you missed since you last looked.
- **Ask anything:** answered from the live match state, in your language.
- **Say this:** a line you can say out loud to join in. Tap for another.
- **Explain with movies, gaming, exams, food or music:** the stakes of a moment through something you love.
- **Look up!** The phone buzzes when the match swings, so you can stay on Instagram the rest of the time.
- **Share with your couch:** a link or QR code that opens the same match at the same moment.

The demo replays a real match ball by ball: the 2024 T20 World Cup final (India v South Africa), with AI cards in all four languages at both levels. Reviewers can open it at any time and use *Jump to* to reach the drama. A second match, India v Pakistan in New York, has its data, model and part of its cards ready; it stays off the match list until every language is complete, rather than switching language mid-match.

Live AI features (catch-up, Ask, new lines, analogies) need a Gemini key with quota. Without it, the app tells the catch-up from the pre-written cards and answers questions from what the cards already explain, in the viewer's language.

## How the AI is used

Language models are good at explaining and bad at arithmetic, so the work is split:

```
OFFLINE
Cricsheet JSON ─► match engine (TS) ─► exact state after every ball
win-probability model (Python, 7,346 T20 matches) ─► win chance per ball
moment detector ─► the balls worth a card (big swings, wickets, fifties, stages)
Gemini ─► cards + briefings × 4 languages × 2 levels
checks (numbers, spoilers, script) + Gemini judge ─► rewrite with feedback, or reject

LIVE
replay clock ─► pre-written cards (never waits on the AI)
Kya hua? / Ask / new line / analogy ─► API routes ─► Gemini, given only facts up to the current ball
                                        └ rate limits, cache, backup model, fallback to the feed
```

- **Grounding:** prompts get facts only up to the current ball, so the model can't spoil a result, even one it remembers. Tests run every moment of both matches to check this.
- **Win chance:** logistic models (first innings, chase) with a conditions-aware *par score* computed only from earlier matches. On held-out seasons this beats both a no-conditions model and gradient boosting. See [`pipeline/out/winprob_report.md`](pipeline/out/winprob_report.md).
- **Quality gates:** every card passes deterministic checks and an LLM judge before it is saved ([`scripts/generate-cards.ts`](scripts/generate-cards.ts)).

The app's `/how-it-works` page has the full explanation and the model metrics.

## Run it

Requires Node 24+ (`nvm use`).

```bash
npm install
npm run dev            # http://localhost:3000
```

Without a Gemini key the app still works: it uses plain English cards built from the match data, and the live features say the AI is unavailable.

### Add AI

Create `.env.local`:

```bash
GEMINI_API_KEY=...
# optional overrides (defaults: gemini-3.5-flash offline; gemini-3.5-flash-lite live, gemini-3.1-flash-lite as backup)
GEMINI_GEN_MODEL=...
GEMINI_JUDGE_MODEL=...
GEMINI_LIVE_MODEL=...
GEMINI_LIVE_FALLBACK_MODEL=...
# optional, shared rate limits and cache across server instances
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

```bash
npm run gemini:check                                         # lists models, tests each configured one
npm run cards -- --match 1415755 --lang en --level new --limit 5   # small sample first
npm run cards                                                # everything (resumable)
```

Cards are written to `public/cards/<match>/<lang>.<level>.json`. Run reports go to `docs/ai-reports/`.

### Rebuild the data and model

```bash
cd pipeline && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
# download Cricsheet JSON zips (t20s_male, ipl, bbl, psl, cpl, ntb, sat) into pipeline/data/raw/<name>/ and unzip
.venv/bin/python -I scripts/build_dataset.py data/processed/balls.csv.gz data/raw/*
.venv/bin/python -I scripts/train_winprob.py data/processed/balls.csv.gz out 1415755 1415719
cd .. && npm run data:model && npm run data:matches
```

### Tests

```bash
npm test          # model parity with Python, engine vs real scorecards, spoiler-safety, checks
npm run test:e2e  # Playwright smoke test against a production build
```

## Data and credits

- Ball-by-ball data from [Cricsheet](https://cricsheet.org), under the Open Data Commons Attribution License.
- Facts about the demo matches that are not in the data are hand-checked, in `data/curated/`.
- Built with Next.js, React, TypeScript, Tailwind CSS, Motion, Zod, Python and scikit-learn. Gemini runs inside the product; Claude Code was used as the coding agent.
