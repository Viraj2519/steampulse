# STEAMPULSE Master Test Document — All 8 Sprints
**Detailed test cases + smoke checklists. Run smoke first. All fails must be fixed before next sprint.**

| Sprints | Detailed Tests | Smoke Items | Format |
|---|---|---|---|
| 8 | 144 test cases | 80 smoke items | Table per sprint + checklist + sign-off |

---

> **CRITICAL — SP3:** `health_grade` is the output grade. `stock_signal`, `confidence` (stock score), and `anomalies` fields **MUST NOT EXIST** in any response or UI element. These belong to SteamStock only.

> **CRITICAL — SP7:** Leaks have **NO stock bridge**. Do not create `bridge_eligible` column. Leaks never appear in `signal_history` or signal heatmap regardless of confidence score.

> **CRITICAL — SP4:** Reddit data comes from **Pullpush.io** (no auth). News data comes from **RSS feeds** (7 gaming outlets) + optional GNews API. No Reddit OAuth. No NewsAPI required.

---

## SPRINT 1 — Scaffold + Steam Integration [1 session]
**Scope:** Full-stack scaffold, Steam API, game search, health panel, publisher resolution, DB baseline.

### Detailed Test Cases
*Run after building the sprint. Every Fail must be resolved before starting the next sprint.*

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP1-01 | API | Search returns results | `GET /api/search?q=cyberpunk` | Array of game objects — appId, name, headerImage. Status 200. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-02 | API | Empty query returns 400 | `GET /api/search?q=` | Status 400 with error message. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-03 | API | Game detail returns all fields | `GET /api/game/1091500` | name, developer, publisher, review_score, review_count, patches[], player_count_delta all present. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-04 | API | Invalid appId returns 404 | `GET /api/game/0000000` | Status 404. No unhandled exception. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-05 | API | Publisher resolves to ticker | `GET /api/publisher/CD%20Projekt` | `{ publisher, ticker: 'OTGLY', exchange: 'OTC' }` | ☐ Pass ☐ Fail ☐ N/A |
| SP1-06 | API | Private publisher flagged | `GET /api/publisher/Valve` | `{ ticker: null, is_private: true }` | ☐ Pass ☐ Fail ☐ N/A |
| SP1-07 | API | Unknown publisher returns 404 | `GET /api/publisher/FakeStudio` | Status 404. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-08 | DB | games table populates on search | Search → `SELECT * FROM games` | Row with correct appId, name, publisher_id. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-09 | DB | publisher_tickers seeded on startup | `SELECT * FROM publishers` | All tickerMap entries present. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-10 | Frontend | Search bar renders + works | Type 'Cyberpunk' in search bar | Dropdown with matching results appears. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-11 | Frontend | Health panel renders all fields | Click a game result | review_score, review_count, player_count_delta, patch list all visible. No undefined. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-12 | Frontend | 30-day player trend shown | Select any game | Trend indicator with numeric delta (e.g. +12%) visible. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-13 | Frontend | Private publisher shows correct state | Search Portal 2 (Valve) | 'Not publicly traded' shown. No broken ticker display. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-14 | CSS | Zero inline styles in DOM | Inspect Elements in DevTools | No `style=` attributes anywhere except runtime geometry. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-15 | Error | Missing Steam API key handled | Remove key from .env → search | Graceful UI error message. Server logs it. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP1-16 | Error | DB connection failure handled | Bad Neon string → start server | API returns 500. No unhandled promise rejection. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist
*All items must pass before closing the sprint session.*

- [ ] Server starts without errors on `npm run dev`
- [ ] Frontend loads at localhost:5173 — no console errors
- [ ] Search 'Hollow Knight' returns at least one result
- [ ] Clicking a result renders the health panel
- [ ] Review score, patch list, player delta all visible
- [ ] Publisher ticker shown in publisher strip
- [ ] Valve shows 'Not publicly traded'
- [ ] No TypeScript compilation errors
- [ ] No undefined or NaN values in UI
- [ ] DB tables exist and queryable

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________

---

## SPRINT 2 — Stock Chart + Alpha Vantage [1 session]
**Scope:** Stock data fetch, 24h caching, RSI computation, chart rendering, private publisher fallback.

### Detailed Test Cases

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP2-01 | API | Valid ticker returns price series | `GET /api/stock/EA` | time_series[], currentPrice, change, changePercent, rsi_14, delta7d, delta30d. Status 200. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-02 | API | OTC ticker works | `GET /api/stock/OTGLY` | Valid data returned for CDPR ADR. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-03 | API | Invalid ticker handled | `GET /api/stock/XXXFAKE` | Status 404 or 422. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-04 | DB | Stock data cached 24h | `GET /api/stock/EA` twice same day → check AV calls | Only one Alpha Vantage API call. Second returns from `stock_prices` DB. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-05 | Computation | RSI-14 correct | Fetch EA → check rsi_14 | Value 0–100. Within 0.5 of manual calculation for same dates. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-06 | Computation | RSI label correct | Check label for various RSI values | RSI > 70 = Overbought. RSI < 30 = Oversold. Between = Neutral. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-07 | Computation | 7-day and 30-day deltas correct | Fetch stock → check delta fields | Both within 0.1% of manual calculation. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-08 | Frontend | Chart renders with data | Select EA game → check stock panel | Line chart renders with price data. No blank panel. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-09 | Frontend | 30D/90D/1Y toggle works | Click each toggle | ~30, ~90, ~252 trading days shown respectively. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-10 | Frontend | Metrics strip complete | Load any public publisher | Current price, 7d delta, 30d delta, volume, RSI all visible. Correct colours. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-11 | Frontend | Private publisher fallback | Select Valve game | 'Not publicly traded' state. No broken chart or errors. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-12 | Frontend | Delta colour correct | Check positive vs negative delta | Positive green, negative red, zero/neutral grey. | ☐ Pass ☐ Fail ☐ N/A |
| SP2-13 | Error | Rate limit (25 calls) handled | Exhaust free tier → attempt fetch | UI shows 'Rate limit reached — try again tomorrow'. No crash. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist

- [ ] Stock panel appears after selecting a game
- [ ] Price chart renders for EA with real data
- [ ] 30/90/1Y toggle switches range correctly
- [ ] Current price non-zero
- [ ] RSI shown with correct label
- [ ] Delta values correct sign and colour
- [ ] Private publisher shows correct fallback
- [ ] Second fetch same day hits DB cache — no second AV call
- [ ] No console errors

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________

---

## SPRINT 3 — AI Analysis Card — Health Report [1 session] ✅ Complete
**Scope:** Groq API (Llama 3.3 70B), SteamPulse prompt contract, health grade output, report card.
**CRITICAL: no `stock_signal`, no `confidence` (stock score), no `anomalies` fields.**

### Detailed Test Cases

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP3-01 | API | Analyze returns full schema | `POST /api/analyze` with valid payload | health_grade, health_reasoning, game_portfolio_summary, sentiment_narrative, earnings_context, active_leaks_summary, risk_factors[], watch_points[], last_updated all present. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-02 | API | health_grade valid enum | Check health_grade value | Exactly: Strong \| Stable \| Weakening \| Distressed. Nothing else. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-03 | API | risk_factors exactly 3 items | Check risk_factors array | Array length = 3. All strings. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-04 | API | watch_points 2–3 items | Check watch_points array | Length 2 or 3. All strings. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-05 | API | NO stock_signal field | Inspect full response JSON | `stock_signal` field MUST NOT EXIST in response. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-06 | API | NO confidence field | Inspect full response JSON | `confidence` field (as stock score) MUST NOT EXIST. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-07 | API | NO anomalies field | Inspect full response JSON | `anomalies` field MUST NOT EXIST. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-08 | API | Invalid payload returns 400 | `POST` with empty body | Status 400 with field-level validation. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-09 | Prompt | Prompt contains all required input fields | Log prompt before Groq call | game_name, publisher, ticker, review_score, review_trend_30d, patch_count_30d, player_delta_30d, stock_delta_30d, rsi, reddit_sentiment_avg, news_sentiment_avg all present. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-10 | Frontend | Analyze button on-demand only | Load game panel — observe auto-load | Button visible. Does NOT fire automatically. Never in useEffect. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-11 | Frontend | Loading state during call | Click Analyze → watch UI | Spinner/skeleton shown. Button disabled. No duplicate calls. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-12 | Frontend | Health grade badge correct colour | Complete analysis for each grade | Strong=green, Stable=blue, Weakening=amber, Distressed=red. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-13 | Frontend | All report sections rendered | Complete analysis → inspect card | All 7 fields rendered. No undefined, no empty, no [object Object]. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-14 | Frontend | Disclaimer text visible | Check card footer | 'Research tool — not financial advice' present. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-15 | Error | Groq timeout handled | Simulate API timeout | Error state on card (button hidden). No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP3-16 | Error | Malformed JSON from Groq handled | Mock Groq returning plain text | Backend catches parse error. Returns 500. No undefined rendered in UI. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist

- [ ] Analyze button visible — not auto-triggered
- [ ] Loading state shows on click
- [ ] health_grade badge renders correct colour
- [ ] All 7 report sections visible with real data
- [ ] NO `stock_signal` field in response or UI
- [ ] NO `confidence` field (stock score) in response or UI
- [ ] Disclaimer text on card
- [ ] Error state renders if API fails
- [ ] Private publisher analysis works (no stock data in prompt)
- [ ] Re-clicking Analyze refreshes the card

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________

---

## SPRINT 4 — RSS News + Reddit Archive Sentiment [1 session]
**Scope:** Pullpush.io Reddit archive (no auth), 7-outlet RSS news feeds, FinBERT scoring, sentiment panel, DB caching. No Reddit OAuth. No NewsAPI required.

### Detailed Test Cases

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP4-01 | API | Pullpush returns mention data | `GET /api/sentiment/reddit/EA` | Array of posts with title, score, date, subreddit. Status 200. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-02 | API | Velocity 30-day array | Check mentionsPerDay field | Array of 30 objects `{ date, count }`. No gaps. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-03 | API | Spike detection works | Use publisher with known Reddit activity | `spikeDetected: true` when count > 2× rolling average. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-04 | API | Correct subreddits fetched | Inspect Pullpush query params | Includes `GamingLeaksAndRumours`, `games`, publisher sub. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-05 | DB | Pullpush cached 6h TTL | Fetch twice within 6h → check logs | Only one Pullpush API call. Second from DB. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-06 | API | RSS returns headlines | `GET /api/sentiment/news/Ubisoft` | Array with title, source, date, sentiment. All from last 30 days. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-07 | API | All 7 RSS feeds queried | Inspect rssService logs | All 7 feed URLs attempted. Failed feeds skip gracefully. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-08 | API | Sentiment label per headline | Check sentiment field | Each headline has: positive \| neutral \| negative. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-09 | API | GNews fallback optional | Remove GNEWS_API_KEY → fetch news | Falls back to RSS-only silently. No crash. Results still returned. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-10 | Computation | Averages computed | Check redditSentimentAvg + newsSentimentAvg | Both numeric, −1 to 1. Correctly averaged. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-11 | Frontend | Sentiment panel renders | Select game → check panel | Reddit velocity chart + news list both visible. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-12 | Frontend | Spike visible on chart | Find publisher with spike | Spike visually prominent. Date marked. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-13 | Frontend | Headlines with badges | Check news section | Positive/neutral/negative badge per headline. Correct colours. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-14 | AI | Prompt includes sentiment data | Log prompt after Sprint 4 data loads → analyze | redditSentimentAvg + newsSentimentAvg present in Groq/Llama prompt. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-15 | Error | Pullpush timeout handled | Simulate 504 from Pullpush | Panel shows 'Reddit data unavailable'. Rest of app works. | ☐ Pass ☐ Fail ☐ N/A |
| SP4-16 | Error | Bad RSS feed handled | One feed returns malformed XML | That feed skipped. Others still processed. No crash. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist

- [ ] Sentiment panel visible below stock chart
- [ ] Reddit velocity chart shows 30 data points
- [ ] Spike flagged for a high-activity publisher
- [ ] News headlines from at least 3 different RSS sources listed
- [ ] Headlines have sentiment badges
- [ ] Data cached — second load instant
- [ ] AI prompt includes sentiment averages
- [ ] No console errors in sentiment panel
- [ ] Empty state shows when no news found
- [ ] GNews absent does not crash the app

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________

---

## SPRINT 5 — Python NLP Microservice — FinBERT + VADER [1 session]
**Scope:** Flask microservice on 5001, FinBERT for financial text, VADER for social text, Express integration, signal heatmap.

### Detailed Test Cases

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP5-01 | Microservice | Flask starts on port 5001 | `python main.py` → `GET /health` | `{ status: 'ok' }` returned. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-02 | FinBERT | Positive headline scores >0.3 | `POST { texts: ['EA beats earnings'], context: 'financial' }` | score > 0.3, label = positive. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-03 | FinBERT | Negative headline scores <−0.3 | POST known bad earnings headline | score < −0.3, label = negative. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-04 | FinBERT | Batch of 10 works | POST 10 headlines → check response | 10 score objects. No partial failures. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-05 | VADER | Positive social text scores >0.3 | POST Reddit hype post | score > 0.3, label = positive. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-06 | VADER | Emoji handled | POST '🔥 best patch ever!' | No error. Positive score returned. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-07 | Routing | context=financial → FinBERT | POST with context=financial → check logs | FinBERT model used, not VADER. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-08 | Routing | context=social → VADER | POST with context=social → check logs | VADER used, not FinBERT. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-09 | Integration | Express calls microservice | Trigger sentiment fetch from Express | `POST /nlp/score` called with correct payload. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-10 | Integration | Fallback when Python down | Stop Python → trigger sentiment | Express returns degraded response. 'NLP unavailable' in UI. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-11 | Frontend | Signal heatmap renders | Load publisher with full data | Grid with labelled colour-coded cells. No blank panel. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-12 | Frontend | Heatmap colours correct | Compare cell colours to scores | Positive=green, negative=red, neutral=grey/yellow. | ☐ Pass ☐ Fail ☐ N/A |
| SP5-13 | Performance | Batch of 20 under 5s | POST 20 headlines → time response | < 5000ms on local machine. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist

- [ ] Flask starts on port 5001 without errors
- [ ] `GET /health` returns `{ status: 'ok' }`
- [ ] FinBERT scores positive earnings headline as positive
- [ ] VADER scores Reddit hype post as positive
- [ ] Express calls Python and receives scores
- [ ] Signal heatmap renders with labelled cells
- [ ] Fallback renders when Python is stopped
- [ ] No import errors on Python startup

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________

---

## SPRINT 6 — EDGAR Earnings Integration [1 session]
**Scope:** SEC EDGAR, earnings parsing, beat/miss, FinBERT on guidance, earnings timeline UI.

### Detailed Test Cases

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP6-01 | API | EDGAR returns 4 quarters | `GET /api/financials/EA` | 4 objects with period, revenue, eps, beatMiss, guidanceSentiment. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-02 | API | Non-US returns unavailable | `GET /api/financials/UBI.PA` | `{ available: false, reason: 'Non-US listing' }`. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-03 | API | Private returns unavailable | `GET /api/financials/PRIVATE` | `{ available: false, reason: 'Private company' }`. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-04 | Parsing | Beat classified correctly | Fetch quarter with known beat | beatMiss = 'beat' when EPS > consensus. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-05 | Parsing | Miss classified correctly | Fetch quarter with known miss | beatMiss = 'miss' when EPS < consensus. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-06 | Parsing | Guidance FinBERT scored | Check guidanceSentiment field | Numeric −1 to 1. Positive guidance > 0. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-07 | Frontend | Earnings timeline renders | Load EA → check earnings panel | 4 quarter blocks with period, revenue, EPS, BEAT/MISS badge. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-08 | Frontend | BEAT badge green | Check beat quarter badge | Green background, BEAT label. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-09 | Frontend | MISS badge red | Check miss quarter badge | Red background, MISS label. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-10 | Frontend | Non-US unavailable state | Load Ubisoft → earnings panel | 'Not available for non-US listings'. No broken UI. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-11 | AI | Prompt includes earnings | Analyze after Sprint 6 data → log prompt | earnings_beat_miss + guidance_sentiment present in Groq/Llama prompt. | ☐ Pass ☐ Fail ☐ N/A |
| SP6-12 | Error | EDGAR timeout handled | Simulate timeout | 'Temporarily unavailable' shown. No crash. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist

- [ ] EA earnings panel shows 4 quarters
- [ ] Beat/miss badges correct colours
- [ ] Revenue values non-zero
- [ ] Guidance sentiment score present (−1 to 1)
- [ ] Ubisoft shows unavailable state cleanly
- [ ] AI prompt includes earnings fields
- [ ] No EDGAR rate limit issues

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________

---

## SPRINT 7 — Leak Intelligence Module — No Bridge [60–75 min]
**Scope:** Leak ingestion via Pullpush.io Reddit archive, ESRB, USPTO. AI (Groq/Llama) classification. Credibility scoring. NO STOCK BRIDGE — leaks isolated from signal heatmap regardless of confidence.

### Detailed Test Cases

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP7-01 | Ingestion | Pullpush Reddit ingestion works | Trigger leak scan for CDPR | Posts from `r/GamingLeaksAndRumours` fetched via Pullpush.io. Raw text stored. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-02 | Ingestion | ESRB scraper works | Run ESRB scraper | Recently rated titles with publisher returned. Unannounced flagged. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-03 | Ingestion | USPTO trademark works | Run trademark scan for EA | Recent filings stored in leaks table. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-04 | AI | Classifier returns valid JSON | POST raw Reddit post to Groq/Llama classifier | publisher_affected, claim_type, claim_specificity (1–5), verifiable_anchors[], comment_tone, summary all present. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-05 | AI | claim_type valid enum | Classify 5 different posts | Values only: sequel \| delay \| cancellation \| acquisition \| new_ip \| dlc \| other. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-06 | Scoring | ESRB scores ≥ 95% | Ingest ESRB filing → check confidence | Confidence ≥ 0.95. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-07 | Scoring | Reddit scores 30–50% base | Ingest Reddit post → check confidence | Base score 0.30–0.50 before corroboration. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-08 | Scoring | Time decay applied | Set leak date to 3 months ago | Score reduced ~30% from base. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-09 | Corroboration | 2 sources boosts score | Add same claim from 2 independent sources | corroboration_count = 2. Confidence boosted by ~15%. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-10 | Corroboration | Same-source duplicate not counted | Add same post twice from same source | corroboration_count = 1. No double-counting. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-11 | Bridge | NO bridge at ANY confidence | Create leak confidence 0.96 (ESRB) → check signal_history | Leak NOT in signal_history. Stays in leaks table only. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-12 | DB | No bridge_eligible column | Check leaks table schema | `bridge_eligible` column does NOT exist. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-13 | Feedback | CONFIRMED updates source accuracy | Mark leak CONFIRMED → check source_accuracy | confirmed +1, accuracy_pct recalculated. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-14 | Feedback | DENIED updates source accuracy | Mark leak DENIED → check source_accuracy | denied +1, accuracy_pct recalculated. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-15 | Frontend | Leak cards render | Load publisher with active leaks | Cards with confidence %, source tier badge, corroboration count, age indicator. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-16 | Frontend | Badge colours correct | Check low vs high confidence leaks | <50%=grey, 50–70%=amber, 70–85%=orange, 85%+=green. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-17 | Frontend | Source accuracy panel renders | Check source accuracy section | Table with source name, total, confirmed, denied, accuracy %. | ☐ Pass ☐ Fail ☐ N/A |
| SP7-18 | Frontend | No leaks in signal heatmap | Check heatmap after adding high-confidence leak | Heatmap unchanged — no leak-sourced cells. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist

- [ ] Leak panel renders with cards
- [ ] ESRB filing scores ≥ 95% automatically
- [ ] Corroboration count increments for 2+ independent sources
- [ ] Leaks do NOT appear in signal heatmap regardless of confidence
- [ ] `leaks` DB table has NO `bridge_eligible` column
- [ ] Source accuracy updates after confirmed/denied
- [ ] Leak panel does not break other panels
- [ ] No API key visible in AI classifier logs

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________

---

## SPRINT 8 — Publisher Health Report UI + Export [60–75 min]
**Scope:** Full narrative report panel, health grade badge, collapsible sections, PDF/CSV export, report history, mobile responsiveness, dark/light theme, all loading/error/empty states.

### Detailed Test Cases

| ID | Category | Description | Steps | Expected Result | Pass/Fail |
|---|---|---|---|---|---|
| SP8-01 | Frontend | All 7 sections render | Complete analysis → inspect ReportPanel | health_grade, health_reasoning, game_portfolio, sentiment_narrative, earnings_context, active_leaks_summary, risk_factors, watch_points all visible. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-02 | Frontend | Strong = green badge | Force Strong grade | Green badge, STRONG label. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-03 | Frontend | Stable = blue badge | Force Stable grade | Blue badge, STABLE label. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-04 | Frontend | Weakening = amber badge | Force Weakening grade | Amber badge, WEAKENING label. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-05 | Frontend | Distressed = red badge | Force Distressed grade | Red badge, DISTRESSED label. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-06 | Frontend | Sections collapse/expand | Click each section header | Collapses and expands. State persists in session. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-07 | Export | PDF downloads | Click Export → PDF | PDF downloads. Contains: publisher name, health grade, all 7 sections, disclaimer, timestamp. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-08 | Export | CSV downloads | Click Export → CSV | CSV with signal values, dates, scores. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-09 | Export | Disclaimer on exports | Open PDF → search for text | 'This is a research tool — not financial advice' present. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-10 | History | Last 5 stored per publisher | Run 6 analyses → check history | 5 most recent shown. Oldest dropped. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-11 | History | Clicking entry shows that report | Click past report in history | That report's data renders in ReportPanel. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-12 | Mobile | Layout correct at 375px | Set browser to 375px | All panels stack vertically. No overflow. Text readable. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-13 | Mobile | Charts readable on mobile | Check charts at 375px | Charts resize. Labels not overlapping. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-14 | Mobile | Touch targets ≥ 44×44px | Inspect Analyze + Export buttons at 375px | Both meet 44×44px minimum. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-15 | Theme | Dark mode renders | Toggle dark mode | All panels switch. No white flash. Persists on refresh. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-16 | Theme | Light mode renders | Toggle to light | All panels correct. No dark artifacts. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-17 | States | Loading skeletons show | Throttle to Slow 3G → load | All panels show skeletons. No blank white panels. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-18 | States | Error boundary catches crash | Force React error in one panel | That panel shows fallback. Others unaffected. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-19 | States | Empty publisher state | Search publisher with no Steam games | 'No games found' message. No crash. | ☐ Pass ☐ Fail ☐ N/A |
| SP8-20 | E2E | Full flow works | Search → analyze → export | All panels render. Report exports cleanly. No errors. | ☐ Pass ☐ Fail ☐ N/A |

### Smoke Checklist

- [ ] Health grade badge renders correct colour
- [ ] All 7 report sections visible with data
- [ ] Sections collapse and expand
- [ ] PDF downloads and contains full report + disclaimer
- [ ] CSV downloads with correct columns
- [ ] Report history shows last 5 entries
- [ ] Full layout correct at 375px
- [ ] Dark and light mode both render without artifacts
- [ ] Loading skeletons on slow connection
- [ ] End-to-end: search → health → stock → sentiment → leaks → analyze → export

**Sprint sign-off: All smoke items pass** ☐ &nbsp;&nbsp; Date: ___________ &nbsp;&nbsp; Notes: _______________
