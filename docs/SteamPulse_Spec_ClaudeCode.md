# STEAMPULSE Build Specification — For Claude Code
**Publisher & game health analysis platform. No ML. No predictions. Pure data + AI narrative.**

| Sprints | Stack | AI | DB | Prediction? |
|---|---|---|---|---|
| 8 | React + TS + Vite \| Express \| Python Flask | Llama 3.3 70B via Groq | PostgreSQL via Neon + Prisma | None — analysis only |

---

## HOW TO USE THIS DOC
At the start of each sprint session tell Claude Code:
1. Which sprint number
2. Paste your current file tree
3. Your API keys for that sprint

Claude Code reads this doc as ground truth and builds accordingly.

---

## 1. What We Are Building

SteamPulse ingests Steam game data, gaming RSS news feeds, SEC financial filings, and leak intelligence — then uses **Llama 3.3 70B via Groq** to synthesize everything into a structured publisher health report. One grade (**Strong / Stable / Weakening / Distressed**), seven narrative sections, PDF export. There is no ML regression model, no directional probability, no stock bridge, no watchlist alerts.

The tool answers: *'What is happening with this publisher right now and why?'*

**What the user sees:**
- Search a game or publisher name
- Game health panel — review score, review trend, patch list, player count delta
- Stock chart — price context only, not prediction (Alpha Vantage)
- Sentiment panel — gaming RSS feed headlines scored by FinBERT/VADER + Pullpush.io Reddit archive data
- Earnings timeline — last 4 quarters, beat/miss, guidance sentiment (EDGAR)
- Leak panel — active rumours with credibility scores, corroboration count, source accuracy
- Analysis card — Llama 3.3 70B (Groq) health grade + full narrative report
- Export — PDF of the full report

---

## 2. Full Stack

| Layer | Technology | Port |
|---|---|---|
| Frontend | React + TypeScript + Vite | 5173 |
| Backend | Express + Node.js + TypeScript | 3001 |
| NLP Microservice | Python Flask — FinBERT + VADER | 5001 |
| Database | PostgreSQL (Neon) — Prisma ORM | Neon cloud |
| AI Engine | Llama 3.3 70B via Groq (`groq-sdk`) | — |
| Stock Data | Alpha Vantage | — |
| Game Data | Steam Web API | — |
| Financial Filings | SEC EDGAR API (no key needed) | — |
| News Data | RSS feeds (7 gaming outlets) + GNews API (optional) | — |
| Reddit Archive | Pullpush.io REST API (no key needed) | — |

---

## 3. Folder Structure

Every CSS rule lives in a `.module.css` file colocated with its component. Zero inline styles except runtime-calculated geometry. This is non-negotiable.

```
steampulse/
├── frontend/src/
│   ├── components/
│   │   ├── GameHealthPanel/     index.tsx + GameHealthPanel.module.css
│   │   ├── StockChart/          index.tsx + StockChart.module.css
│   │   ├── SentimentPanel/      index.tsx + SentimentPanel.module.css
│   │   ├── EarningsTimeline/    index.tsx + EarningsTimeline.module.css
│   │   ├── LeakModule/          index.tsx + LeakModule.module.css
│   │   ├── SignalHeatmap/       index.tsx + SignalHeatmap.module.css
│   │   ├── AnalysisCard/        index.tsx + AnalysisCard.module.css
│   │   └── ReportPanel/         index.tsx + ReportPanel.module.css
│   ├── pages/           SearchPage.tsx  PublisherPage.tsx
│   ├── hooks/           useGameData.ts  useStockData.ts  useSentiment.ts
│   │                    useAnalysis.ts  useLeaks.ts
│   ├── types/           game.ts  stock.ts  sentiment.ts  analysis.ts  leak.ts
│   ├── utils/           formatters.ts  chartHelpers.ts  constants.ts
│   └── App.tsx  main.tsx  router.tsx  queryClient.ts
├── backend/src/
│   ├── routes/          game.ts  stock.ts  sentiment.ts  analyze.ts
│   │                    financials.ts  leaks.ts
│   ├── services/        steamService.ts  stockService.ts  pullpushService.ts
│   │                    rssService.ts  edgarService.ts  aiService.ts
│   │                    leakService.ts  nlpService.ts  cacheService.ts
│   ├── middleware/      errorHandler.ts  rateLimiter.ts  validator.ts
│   ├── types/           api.ts  steam.ts  stock.ts  sentiment.ts  leak.ts
│   └── utils/           tickerMap.json  rsiCalculator.ts  rssFeedList.ts
├── nlp/app/
│   ├── routes/          score.py  health.py
│   ├── models/          finbert_scorer.py  vader_scorer.py  router.py
│   └── schemas/         score_request.py  score_response.py
├── database/
│   ├── prisma/schema.prisma
│   ├── prisma/migrations/
│   ├── prisma/seed/     seedPublishers.ts  seedTickerMap.ts
│   └── client.ts        SINGLETON — import only from here
├── docs/                spec + test docs
├── tests/backend/       tests/nlp/  tests/e2e/
├── CLAUDE.md            READ FIRST every session
└── .env.example  .gitignore  README.md
```

---

## 4. Environment Variables & Security Rules

**CLAUDE CODE MUST NEVER** ask for, receive, store, log, or print any API key or secret. Keys live in `.env` files only.

**Security rules — enforced always:**
- Never ask the developer for an API key in conversation
- Never read, print, or log the contents of any `.env` file
- Never hardcode any key, token, or secret in any source file
- Never commit `.env` files — `.gitignore` must include `.env` on line 1
- All keys accessed via `process.env` only — never imported as variables at module level
- If a key is missing from `process.env` at runtime, throw a startup error with the key NAME only — never the value

### Sprint 1 — create these files with placeholders then PAUSE

Claude Code creates all `.env` files with `FILL_IN_` placeholders. Then outputs a STOP block listing which values the developer must fill before continuing. Claude Code waits for the developer to reply **'env ready'**.

**backend/.env**
```
DATABASE_URL=FILL_IN_YOUR_NEON_CONNECTION_STRING
STEAM_API_KEY=FILL_IN_YOUR_STEAM_API_KEY
ALPHA_VANTAGE_KEY=FILL_IN_YOUR_ALPHA_VANTAGE_KEY
GROQ_API_KEY=FILL_IN_YOUR_GROQ_API_KEY
GNEWS_API_KEY=FILL_IN_YOUR_GNEWS_API_KEY
NLP_SERVICE_URL=http://localhost:5001
PORT=3001
```

**frontend/.env**
```
VITE_API_BASE_URL=http://localhost:3001
```

**nlp/.env**
```
PORT=5001
```

### Startup validation — required in `backend/src/index.ts`
```typescript
const REQUIRED_ENV = [
  'DATABASE_URL', 'STEAM_API_KEY', 'ALPHA_VANTAGE_KEY', 'GROQ_API_KEY'
];
const missing = REQUIRED_ENV.filter(k => !process.env[k]);
if (missing.length > 0) {
  console.error('Missing env vars:', missing.join(', '));
  process.exit(1);
}
```

`GNEWS_API_KEY` is optional — if absent, the news service falls back to RSS-only mode.

### Where to get each key

| Key | Where | Free tier | Sprint |
|---|---|---|---|
| `DATABASE_URL` | neon.tech → new project → connection string | Free 3GB | 1 |
| `STEAM_API_KEY` | store.steampowered.com/dev/apikey — instant | 100k req/day | 1 |
| `ALPHA_VANTAGE_KEY` | alphavantage.co → Get Free API Key | 25 req/day | 2 |
| `GROQ_API_KEY` | console.groq.com → API Keys → Create (no billing required) | 14,400 req/day | 3 |
| `GNEWS_API_KEY` | gnews.io/register (optional) | 100 req/day | 4 |
| Pullpush.io | No key needed — public REST API | Unlimited | 4 |
| EDGAR | No key needed — public API | Unlimited | 6 |
| RSS feeds | No key needed — standard RSS | No limit | 4 |

---

## 5. Database Schema (Prisma)

Always import Prisma from `database/client.ts` — never instantiate `new PrismaClient()` directly. Prevents Neon connection exhaustion. Wrap all DB ops in `try/finally`.

| Table | Purpose | Key Columns |
|---|---|---|
| `games` | Steam game registry | `app_id`, `name`, `publisher_id`, `genre_tags` |
| `publishers` | Publisher registry | `id`, `name`, `steam_name`, `ticker`, `exchange`, `is_private` |
| `signal_history` | Time-series of all signal values | `publisher_id`, `signal_type`, `value`, `timestamp` |
| `stock_prices` | Cached Alpha Vantage data | `ticker`, `date`, `open`, `close`, `volume`, `rsi_14` |
| `leaks` | Leak archive — NO bridge_eligible column | `id`, `publisher_id`, `claim_type`, `source`, `source_tier`, `confidence`, `status`, `confirmed_at` |
| `source_accuracy` | Empirical leaker track record | `source_id`, `source_name`, `total_leaks`, `confirmed`, `denied`, `accuracy_pct` |
| `publisher_reports` | Full AI narrative per analysis run | `publisher_id`, `report_json`, `health_grade`, `created_at` |

`correlation_matrix` and `watchlist` tables do **NOT** exist in SteamPulse. Do not create them.

---

## 6. AI Prompt Contract (Llama 3.3 70B via Groq)

The AI must return **JSON ONLY**. No markdown, no backticks, no preamble. Use `response_format: { type: 'json_object' }` in the Groq SDK call. Backend validates this schema before rendering. Any deviation is a bug.

### Input fields sent to AI

| Field | Type | Notes |
|---|---|---|
| `game_name` | string | Primary game searched |
| `publisher` | string | Publisher name |
| `ticker` | string \| null | Stock ticker or null if private |
| `review_score` | number | 0–100 percentage |
| `review_trend_30d` | number | Delta over 30 days — positive or negative |
| `patch_count_30d` | number | Number of patches in last 30 days |
| `player_delta_30d` | number | % change in concurrent players |
| `stock_delta_30d` | number \| null | % price change over 30 days. Null if private. |
| `rsi` | number \| null | 14-day RSI. Null if private. |
| `reddit_sentiment_avg` | number | −1 to 1 average VADER score from Pullpush data |
| `news_sentiment_avg` | number | −1 to 1 average FinBERT score from RSS feeds |
| `earnings_beat_miss` | string \| null | beat / miss / in-line / null if unavailable |
| `guidance_sentiment` | number \| null | FinBERT score on guidance language |
| `active_leaks` | array | Array of `{ claim_type, confidence, source_tier }` |

### Output schema
```json
{
  "health_grade": "Strong" | "Stable" | "Weakening" | "Distressed",
  "health_reasoning": "string — 2-3 sentences explaining the grade",
  "game_portfolio_summary": "string — which games healthy vs declining. Max 3 sentences.",
  "sentiment_narrative": "string — plain English read of RSS news + Reddit archive. Max 3 sentences.",
  "earnings_context": "string — how financials fit trajectory. Max 2 sentences.",
  "active_leaks_summary": "string | null — top leaks and credibility. Max 2 sentences.",
  "risk_factors": ["string", "string", "string"],   // exactly 3
  "watch_points": ["string", "string"],              // 2-3 items
  "last_updated": "ISO timestamp"
}
```

**NEVER include:** `stock_signal`, `confidence` (as a stock score), `anomalies`, or `directional_probability`. These belong to SteamStock only.

### Groq SDK usage pattern (backend)
```typescript
import Groq from 'groq-sdk';

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
const completion = await client.chat.completions.create({
  model: 'llama-3.3-70b-versatile',
  messages: [{ role: 'user', content: prompt }],
  response_format: { type: 'json_object' },
  temperature: 0.3,
});
const json = JSON.parse(completion.choices[0]?.message?.content ?? '');
```

---

## 7. News RSS Feeds

Stored as a static list in `backend/src/utils/rssFeedList.ts`. Parsed with the `rss-parser` npm package. No API key needed.

| Outlet | RSS URL | Focus |
|---|---|---|
| IGN | `https://feeds.feedburner.com/ign/all` | Broad gaming |
| Eurogamer | `https://www.eurogamer.net/?format=rss` | Publisher/industry |
| Rock Paper Shotgun | `https://www.rockpapershotgun.com/feed` | PC gaming |
| PCGamer | `https://www.pcgamer.com/rss/` | PC gaming |
| Video Games Chronicle | `https://www.videogameschronicle.com/feed/` | Industry/business |
| GamesIndustry.biz | `https://www.gamesindustry.biz/feed/rss` | Business/finance |
| Kotaku | `https://kotaku.com/rss` | Culture/news |

**GNews API** (`GNEWS_API_KEY`) is an optional supplement. If the key is present, the `rssService.ts` also queries GNews for any publisher not appearing in RSS results. If absent, RSS-only mode runs silently.

Fetch and filter headlines by publisher/game name, then pass to FinBERT for scoring. Cache per publisher per session in `signal_history`.

---

## 8. Pullpush.io (Reddit Archive)

No API key required. Public REST API that mirrors Reddit data.

**Base URL:** `https://api.pullpush.io/reddit/search/submission/`

**Key query params:**
| Param | Type | Notes |
|---|---|---|
| `q` | string | Search query (publisher or game name) |
| `subreddit` | string | e.g. `GamingLeaksAndRumours,games` |
| `after` | number | Unix epoch — 30 days ago |
| `before` | number | Unix epoch — now |
| `size` | number | Max 100 per request |

**Implementation in `pullpushService.ts`:**
- Fetch posts from `r/GamingLeaksAndRumours`, `r/games`, and publisher-specific subreddit
- Build `{ date, count }[]` array over 30 days for velocity chart
- Spike detection: day count > 2× rolling average
- Compute `redditSentimentAvg` by passing post titles to VADER (via NLP microservice)
- Cache with 6h TTL in `signal_history`
- On timeout or 5xx, return degraded response — never crash

---

## 9. API Rate Limits & Caching

| Service | Limit | Cache Strategy |
|---|---|---|
| Alpha Vantage | 25 req/day | Cache in `stock_prices` DB with 24h TTL. Never re-fetch same ticker same day. |
| Groq API (Llama 3.3 70B) | 14,400 req/day (free) | On-demand only — button click. Never auto-trigger. |
| Pullpush.io | Reasonable use | Cache mention data with 6h TTL in `signal_history`. |
| RSS feeds | No limit | Fetch once per publisher per session. Cache in DB. |
| GNews API | 100 req/day (optional) | Fetch once per publisher per session. Cache in DB. |
| Steam Web API | 100k req/day | No special caching needed. |
| EDGAR API | Unlimited | Cache filing data with 7-day TTL. |

---

## 10. Publisher → Ticker Map

Stored as `backend/src/utils/tickerMap.json`. Seed into `publishers` DB table on startup.

| Publisher (Steam) | Ticker | Exchange | Notes |
|---|---|---|---|
| Electronic Arts | EA | NASDAQ | Full Alpha Vantage coverage |
| Ubisoft | UBI.PA | Euronext Paris | Use Yahoo Finance fallback if AV fails |
| Take-Two Interactive | TTWO | NASDAQ | Includes Rockstar, 2K |
| CD Projekt | OTGLY | OTC (US ADR) | Use OTGLY not CDR.WA |
| Nintendo | NTDOY | OTC (US ADR) | Covers all Nintendo games |
| Paradox Interactive | PDX.ST | Nasdaq Stockholm | Limited AV coverage |
| Focus Entertainment | FOCUS.PA | Euronext | Good for correlation data |
| Valve | PRIVATE | N/A | Show 'Not publicly traded' in UI |
| Hello Games | PRIVATE | N/A | Show 'Not publicly traded' in UI |
| Behaviour Interactive | PRIVATE | N/A | Canadian studio — private |

---

## 11. Sprint Plan

Eight sprints. Each is one Claude Code session. Sprints build cumulatively — never refactor what was built, only extend. The acceptance criteria at the end of each sprint must all pass before starting the next.

---

### SPRINT 1 — Project Scaffold + Steam Integration [45–60 min]

**Goal:** Working full-stack scaffold. Steam game search. Game health panel. Publisher resolution to ticker.

**What to tell Claude Code:**
> 'Start Sprint 1 from the spec doc. Stack: React/TS/Vite frontend, Express/Node backend, PostgreSQL on Neon. Here is my current file tree: [paste tree output]. Create all .env files with placeholders and wait for me to fill them in before continuing.'

**What gets built:**
- Express: `GET /api/search?q=` — Steam game search
- Express: `GET /api/game/:appId` — game details, review summary, recent patches, player count
- Express: `GET /api/publisher/:name` — resolves publisher name to ticker via `tickerMap.json`
- Prisma schema: `games` + `publishers` tables. Seed tickerMap on startup.
- React: search bar with dropdown results
- React: `GameHealthPanel` — review score, review count, 30-day player trend, patch list
- React: publisher strip showing name, ticker, exchange

**Code rules for this sprint:**
- All styles in `GameHealthPanel.module.css` — zero inline styles
- Prisma singleton imported from `database/client.ts`
- All DB ops wrapped in `try/finally`
- TypeScript strict mode — no `any`

**Acceptance criteria:**
- Search 'Cyberpunk 2077' → health panel renders with review score, patches, player trend
- CD Projekt resolves to ticker OTGLY
- Valve returns `{ is_private: true }` — 'Not publicly traded' shown in UI
- No inline styles anywhere in DOM

---

### SPRINT 2 — Stock Chart + Alpha Vantage [30–45 min]

**Goal:** Real stock data displayed alongside game health. Chart with 30/90/365 toggle. RSI computed server-side. Private publisher fallback.

**What to tell Claude Code:**
> 'Continue from Sprint 1. Add the stock data layer. Here is my current file tree: [paste tree]. Reply env ready if you need me to confirm env vars are set.'

**What gets built:**
- Express: `GET /api/stock/:ticker` — fetches `TIME_SERIES_DAILY` + `GLOBAL_QUOTE` from Alpha Vantage
- Server-side RSI-14 calculation stored in `stock_prices` table
- 24h cache — `stock_prices` DB row prevents re-fetching same ticker same day
- React: `StockChart` component (recharts) — 30D / 90D / 1Y toggle
- Metrics strip: current price, 7d delta %, 30d delta %, volume, RSI with label
- Delta colour: positive green, negative red, neutral grey
- Private publisher: 'Not publicly traded' state — no broken chart

**Acceptance criteria:**
- CDPR (OTGLY) shows real price chart with all three range toggles working
- RSI label shows Overbought / Neutral / Oversold correctly
- Second load of same ticker fetches from DB — only one Alpha Vantage call per day
- Rate limit (25 calls exhausted) shows clean UI message, no crash

---

### SPRINT 3 — AI Analysis Card — Health Report [30–40 min] ✅ Complete

**Goal:** Llama 3.3 70B (via Groq) receives game health + stock context and returns the SteamPulse health report schema. Rendered as an analysis card with health grade badge. SteamPulse output schema has NO `stock_signal`, NO `confidence` (as stock score), NO `anomalies`. Only the fields defined in Section 6 of this spec. Validate this strictly.

**What to tell Claude Code:**
> 'Continue from Sprint 2. Add the Groq/Llama analysis layer. Use the prompt contract from Section 6 of the spec doc exactly. Read the GROQ_API_KEY from process.env — do not ask me for it.'

**What gets built:**
- Express: `POST /api/analyze` — builds structured prompt, calls Llama 3.3 70B via Groq SDK with `response_format: { type: 'json_object' }`, validates JSON response
- Prompt includes all input fields from Section 6 of this spec
- JSON schema validation before returning to frontend — reject malformed responses
- React: `AnalysisCard` — Analyze button (on-demand only, never auto-triggered)
- Health grade badge: Strong=green, Stable=blue, Weakening=amber, Distressed=red
- Loading skeleton during API call. Button disabled during load.
- Error state (button hidden) if Groq API fails
- Disclaimer text: 'Research tool — not financial advice'

**Acceptance criteria:**
- Analyze button visible — does NOT fire automatically on page load
- `health_grade` renders with correct badge colour
- Response JSON validated — missing fields return 500, not undefined in UI
- No `stock_signal` or `confidence` field anywhere in response or UI
- Disclaimer visible on card

---

### SPRINT 4 — RSS News + Reddit Archive Sentiment [45–60 min]

**Goal:** Gaming RSS headlines with FinBERT scoring across 7 outlets. Reddit mention velocity from Pullpush.io with spike detection. Both feed into the AI analysis prompt. No API keys needed for either data source.

**What to tell Claude Code:**
> 'Continue from Sprint 3. Add RSS news and Pullpush Reddit sentiment. No new auth needed — Pullpush and RSS are keyless. GNEWS_API_KEY is optional. Here is my current file tree: [paste tree].'

**What gets built:**
- Express: `GET /api/sentiment/reddit/:publisher` — fetches from Pullpush.io for `r/GamingLeaksAndRumours`, `r/games`, publisher sub
  - Mention velocity: `{ date, count }[]` over 30 days
  - Spike = day count > 2× rolling average
- Express: `GET /api/sentiment/news/:publisher` — fetches all 7 RSS feeds, filters by publisher/game name
  - If `GNEWS_API_KEY` present, also queries GNews as supplement
  - Keyword sentiment scorer per headline — positive / neutral / negative label
- `redditSentimentAvg` + `newsSentimentAvg` computed (−1 to 1 scale)
- 6h TTL cache for Pullpush data. Once-per-session cache for RSS.
- React: `SentimentPanel` — Reddit velocity chart (recharts), news list with sentiment badges
- Claude prompt in `/api/analyze` upgraded to include `redditSentimentAvg` + `newsSentimentAvg`

**Acceptance criteria:**
- Reddit velocity chart shows 30 data points
- Spike visually flagged on chart for publisher with known Reddit activity
- Each headline has positive / neutral / negative badge with correct colour
- Second load returns from cache — no second Pullpush call within 6 hours
- AI analysis prompt now contains sentiment averages

---

### SPRINT 5 — Python NLP Microservice — FinBERT + VADER [60–90 min]

**Goal:** Replace keyword scoring with proper NLP. Python Flask microservice on port 5001. FinBERT for financial text. VADER for social text. Signal heatmap in UI.

**What to tell Claude Code:**
> 'Continue from Sprint 4. Replace the keyword sentiment scorer with the Python NLP microservice. No new env vars needed for this sprint. Here is my current file tree: [paste tree].'

**What gets built:**
- Python Flask: `POST /nlp/score` — accepts `{ texts: string[], context: 'financial' | 'social' }`
  - `context=financial` → FinBERT (`transformers` library, `ProsusAI/finbert`)
  - `context=social` → VADER (`vaderSentiment` library)
  - Returns: `{ scores: { score: number, label: string, confidence: number }[] }`
- `GET /health` → `{ status: 'ok' }`
- Express backend calls `http://localhost:5001/nlp/score` instead of keyword scorer
- Graceful fallback: if Python service down, Express returns degraded response, UI shows 'NLP unavailable'
- React: `SignalHeatmap` — grid of colour-coded cells, one per signal type, labelled

**Acceptance criteria:**
- `GET /health` returns `{ status: 'ok' }`
- FinBERT scores a positive earnings headline as positive (score > 0.3)
- VADER scores a Reddit hype post as positive
- Express correctly calls Python and receives scores
- Signal heatmap renders with colour-coded, labelled cells
- Fallback state renders cleanly when Python is stopped

---

### SPRINT 6 — EDGAR Earnings Integration [45–60 min]

**Goal:** SEC EDGAR API for US-listed publishers. Last 4 quarters with beat/miss classification. Guidance language scored by FinBERT. Non-US and private publishers handled gracefully.

**What to tell Claude Code:**
> 'Continue from Sprint 5. Add EDGAR earnings integration. No new env vars — EDGAR is a free public API with no key. Here is my current file tree: [paste tree].'

**What gets built:**
- Express: `GET /api/financials/:ticker`
  - Fetches recent 10-Q/10-K from SEC EDGAR full-text search API
  - Extracts: period, revenue, EPS, guidance language
  - Beat/miss: beat if EPS > consensus, miss if below, in-line if within 2%
  - `guidanceSentiment`: FinBERT score on forward-looking statements
- Non-US ticker (UBI.PA): returns `{ available: false, reason: 'Non-US listing' }`
- Private publisher: returns `{ available: false, reason: 'Private company' }`
- React: `EarningsTimeline` — 4 quarter blocks, BEAT/MISS badge, revenue trend
- AI prompt upgraded with `earnings_beat_miss` + `guidance_sentiment`

**Acceptance criteria:**
- EA shows 4 quarters with correct beat/miss badges
- Revenue values match known EA quarterly reports
- Ubisoft shows 'not available for non-US listings' — no broken UI
- AI analysis prompt now contains earnings fields

---

### SPRINT 7 — Leak Intelligence Module [60–75 min]

**SteamPulse has NO stock bridge. Leaks stay in the leak module only regardless of confidence score. Do not create a `bridge_eligible` column. Do not add leaks to `signal_history`.**

**Goal:** Leak ingestion from Pullpush.io Reddit archive, ESRB, USPTO. AI (Llama/Groq) classification. Credibility scoring with corroboration and time decay. Confirmed/denied feedback loop updating source accuracy.

**What to tell Claude Code:**
> 'Continue from Sprint 6. Add the Leak Intelligence module. No stock bridge — leaks are isolated. All credentials already in .env from Sprint 1. Here is my current file tree: [paste tree].'

**What gets built:**
- Ingestion: Pullpush.io `r/GamingLeaksAndRumours` scraper, ESRB rating board scraper, USPTO trademark API
- AI leak classifier (Groq/Llama): given raw post text → returns `{ publisher_affected, claim_type, claim_specificity (1–5), verifiable_anchors[], comment_tone, summary }`
- `claim_type` enum: `sequel | delay | cancellation | acquisition | new_ip | dlc | other`
- Credibility scorer: base score by source tier × corroboration multiplier × time decay
  - Source tiers: ESRB=0.95, USPTO=0.85, ResetEra insider=0.70–0.80, known Twitter leaker=0.60–0.75, Reddit=0.30–0.50, 4chan=0.10–0.20
  - Corroboration: same claim from 2 independent sources +15%, 3 sources +25%
  - Time decay: 0–2 weeks full, 2–8 weeks −10%, 2–6 months −30%, 6+ months −50%
- Confirmed/denied feedback: updates `source_accuracy` table
- React: `LeakModule` — leak cards with confidence %, source tier badge, corroboration count, age
- Source accuracy panel — empirical track record per source

**Confidence display labels:**
| Confidence | Label | Badge colour | Stock bridge? |
|---|---|---|---|
| < 50% | RUMOUR | Grey | None — isolated |
| 50–70% | WATCH | Amber | None — isolated |
| 70–85% | STRONG SIGNAL | Orange | None — isolated |
| 85%+ | NEAR-CONFIRMED | Green | None — isolated |

**Acceptance criteria:**
- Leak cards render with confidence %, source tier, corroboration count
- ESRB filing auto-scores ≥ 95%
- Same claim from 2 independent sources: `corroboration_count = 2`, confidence boosted
- No leaks appear in `signal_history` or signal heatmap — bridge disabled
- Marking leak CONFIRMED updates source accuracy correctly
- `leaks` DB table has NO `bridge_eligible` column

---

### SPRINT 8 — Publisher Health Report UI + Export [60–75 min]

**Goal:** Full narrative report panel rendering all AI output fields. Health grade badge. Collapsible sections. PDF export. Report history. Mobile responsive. Dark/light theme.

**What to tell Claude Code:**
> 'Continue from Sprint 7. Build the Publisher Health Report UI and PDF export. This is the final sprint — production-quality polish. No new env vars needed. Here is my current file tree: [paste tree].'

**What gets built:**
- React: `ReportPanel` — renders all 7 AI output sections as a structured readable report
- Sections: Health Grade, Game Portfolio, Sentiment Narrative, Earnings Context, Active Leaks, Risk Factors, Watch Points
- Each section collapsible. State persists during session.
- Report history: last 5 analyses stored per publisher in `publisher_reports` table, viewable
- PDF export: one-click, contains full report + disclaimer + timestamp
- CSV export: all signal values and scores for the publisher
- Disclaimer on every export: 'This is a research tool — not financial advice'
- Mobile-responsive: full layout correct at 375px. Touch targets ≥ 44×44px.
- Dark/light theme toggle. Preference persists on refresh via `localStorage`.
- All panels: loading skeleton, error boundary, empty state

**Acceptance criteria:**
- All 7 report sections render with data — no undefined values
- Health grade badge correct colour for each grade
- Sections collapse and expand
- PDF downloads and contains full report with disclaimer
- Report history shows last 5 entries — clicking one shows that report
- Full layout correct at 375px mobile width
- Dark and light mode both render without artifacts
- End-to-end: search → health → stock → sentiment → leaks → analyze → export all work

---

## 12. Code Conventions — Enforced Every Sprint

| Rule | Detail |
|---|---|
| No inline styles | Zero `style=` attributes on DOM elements. All CSS in `.module.css` files colocated with component. Exception: runtime geometry only. |
| TypeScript strict | Strict mode. No `any` types. All API responses typed with interfaces in `types/` folder. |
| Prisma singleton | Always import from `database/client.ts`. Never `new PrismaClient()` directly. |
| DB try/finally | All database operations wrapped in `try/finally`. Prevents connection leaks. |
| React Query | TanStack React Query for all data fetching. No raw `useEffect` fetch calls. |
| Panel states | Every panel must have: loading skeleton, error boundary, empty state. |
| Mobile first | CSS base at 375px, scale up. Touch targets minimum 44×44px. |
| On-demand AI | Groq/Llama API called on button click only. Never auto-triggered. Never in `useEffect`. |
| Signal language | Never write 'will go up' or 'buy signal'. Stock data is context only. |
| Commits | Format: `type(scope): description` — feat, fix, chore, refactor, test, docs. |

---

## 13. Known Pitfalls — Avoid These

- `.env` files must be in `.gitignore` from line 1. If they ever get committed accidentally, rotate all keys immediately.
- Vite default `App.css` adds `padding: 2rem` on `#root` — breaks mobile touch targets. Remove it in Sprint 1.
- Neon connection exhaustion — always use the Prisma singleton.
- Alpha Vantage 25 req/day limit — cache everything in `stock_prices`. Never call on every render.
- Groq: use `response_format: { type: 'json_object' }` to force clean JSON output. Still validate with `JSON.parse` inside try/catch — wrap in try/catch always.
- Pullpush.io can be slow (2–5s) and occasionally returns 504 — implement a 10s timeout with a degraded fallback, never let it crash the response.
- RSS feeds have inconsistent date formats — normalise all dates to ISO 8601 in `rssService.ts`.
- `rss-parser` throws on malformed feeds — wrap each feed fetch individually so one bad feed doesn't block all others.
- EDGAR returns inconsistent field names across companies — write a defensive parser with fallbacks.
- FinBERT first load is slow (~10–30s to download model weights). Add a loading state in the Python service.
- `touchend` Chrome intervention — check `e.cancelable` before `e.preventDefault()` on touch events.
- Prisma large upserts — chunk to batches of 50 max. Neon free tier times out on large transactions.
- GNews API returns 429 on free tier bursts — treat as optional, fall back to RSS silently.
