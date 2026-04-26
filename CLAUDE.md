# SteamPulse — Claude Code Session Guide

Read this file first, every session.

## What This Project Is

SteamPulse is a publisher & game health analysis platform. It ingests Steam game data, gaming RSS news, SEC financial filings, and leak intelligence, then uses **Llama 3.3 70B via Groq** to synthesize a structured publisher health report. No ML. No predictions. No stock bridge.

Full spec: `docs/SteamPulse_Spec_ClaudeCode.md`
Full test doc: `docs/SteamPulse_TestDoc_ClaudeCode.md`

## Stack

| Layer | Tech | Port |
|---|---|---|
| Frontend | React + TypeScript + Vite | 5173 |
| Backend | Express + Node.js + TypeScript | 3001 |
| NLP | Python Flask — FinBERT + VADER | 5001 |
| DB | PostgreSQL (Neon) via Prisma | Neon cloud |
| AI | Llama 3.3 70B via Groq (`groq-sdk`) | — |
| Stock | Alpha Vantage | — |
| Game data | Steam Web API | — |
| Financials | SEC EDGAR (no key) | — |
| News | RSS feeds — 7 gaming outlets + optional GNews | — |
| Reddit | Pullpush.io REST API (no key) | — |

## Security — Non-Negotiable

- **Never** ask for, print, log, or read any API key in conversation
- **Never** hardcode keys in source files
- All keys via `process.env` only
- `.env` files never committed — `.gitignore` has `.env` on line 1

## Hard Rules — Enforced Every Sprint

| Rule | Detail |
|---|---|
| No inline styles | All CSS in `.module.css` colocated with component. Zero `style=` except runtime geometry. |
| TypeScript strict | No `any`. All responses typed in `types/`. |
| Prisma singleton | Import from `database/client.ts` only. Never `new PrismaClient()`. |
| DB try/finally | Every DB op wrapped in try/finally. |
| React Query | All data fetching via TanStack React Query. No raw useEffect fetch. |
| On-demand AI | AI called on button click only. Never auto-triggered. Never in useEffect. |
| No stock bridge | Leaks never appear in `signal_history` or signal heatmap. No `bridge_eligible` column. |
| No forbidden fields | AI response must never contain `stock_signal`, `confidence` (stock score), or `anomalies`. |

## Groq / Llama SDK Pattern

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

## Required ENV Vars (backend)

```
DATABASE_URL         — Neon PostgreSQL connection string
STEAM_API_KEY        — Steam Web API key
ALPHA_VANTAGE_KEY    — Alpha Vantage (25 req/day, cache 24h)
GROQ_API_KEY         — Groq (14,400 req/day free — console.groq.com, no billing required)
GNEWS_API_KEY        — Optional. Falls back to RSS-only if absent.
NLP_SERVICE_URL      — http://localhost:5001
PORT                 — 3001
```

## Startup Env Validation (backend/src/index.ts)

```typescript
const REQUIRED_ENV = ['DATABASE_URL','STEAM_API_KEY','ALPHA_VANTAGE_KEY','GROQ_API_KEY'];
const missing = REQUIRED_ENV.filter(k => !process.env[k]);
if (missing.length > 0) { console.error('Missing env vars:', missing.join(', ')); process.exit(1); }
```

## Sprint Status

| Sprint | Scope | Status |
|---|---|---|
| 1 | Scaffold + Steam Integration | ✅ Complete |
| 2 | Stock Chart + Alpha Vantage | ✅ Complete |
| 3 | AI Analysis Card (Groq/Llama) | ✅ Complete |
| 4 | RSS News + Pullpush Reddit Sentiment | ⬜ Not started |
| 5 | Python NLP Microservice | ⬜ Not started |
| 6 | EDGAR Earnings Integration | ⬜ Not started |
| 7 | Leak Intelligence Module | ⬜ Not started |
| 8 | Report UI + PDF Export + Mobile + Theme | ⬜ Not started |

## Known Pitfalls

- Vite default `App.css` adds `padding: 2rem` on `#root` — remove it in Sprint 1
- Neon connection exhaustion — always use the Prisma singleton
- Alpha Vantage 25 req/day — cache in `stock_prices` table, never call on every render
- Groq: use `response_format: { type: 'json_object' }` to get clean JSON. Still wrap `JSON.parse` in try/catch.
- Pullpush.io can timeout (504) — use 10s timeout + degraded fallback, never crash
- RSS feeds have inconsistent date formats — normalise to ISO 8601 in `rssService.ts`
- `rss-parser` throws on malformed feeds — wrap each feed fetch individually
- FinBERT first load is slow (10–30s) — add a loading state in Python service
- EDGAR field names are inconsistent across companies — write defensive parser with fallbacks
- Prisma large upserts — batch to 50 max
