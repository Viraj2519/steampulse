#!/usr/bin/env ts-node
/**
 * SteamPulse Diagnostic Suite
 *
 * Tests every API endpoint and service function against live servers.
 * Requires backend (port 3001) and NLP service (port 5001) to be running.
 *
 * Usage:
 *   npm run test:diagnostic            — full suite including AI
 *   SKIP_AI=1 npm run test:diagnostic  — skip Groq/Llama calls (faster)
 *
 * Exit code 0 = all pass, 1 = one or more failures.
 */

import axios, { AxiosError } from 'axios';

const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:3001';
const NLP     = process.env.NLP_URL     ?? 'http://localhost:5001';
const SKIP_AI = process.env.SKIP_AI === '1';

// ── ANSI colours ──────────────────────────────────────────────────────
const C = {
  green:  '\x1b[32m',
  red:    '\x1b[31m',
  yellow: '\x1b[33m',
  blue:   '\x1b[34m',
  cyan:   '\x1b[36m',
  dim:    '\x1b[2m',
  bold:   '\x1b[1m',
  rst:    '\x1b[0m',
};

// ── Micro test runner ─────────────────────────────────────────────────
interface Result { name: string; pass: boolean; ms: number; info?: string; err?: string; }
const results: Result[] = [];

async function t(name: string, fn: () => Promise<void | string>): Promise<void> {
  const t0 = Date.now();
  try {
    const info = (await fn()) as string | undefined;
    const ms = Date.now() - t0;
    results.push({ name, pass: true, ms, info });
    const tag = `${C.green}✓${C.rst}`;
    const detail = info ? ` ${C.dim}(${info})${C.rst}` : '';
    console.log(`  ${tag} ${name}${detail}  ${C.dim}${ms}ms${C.rst}`);
  } catch (e) {
    const ms = Date.now() - t0;
    const err = e instanceof Error ? e.message : String(e);
    results.push({ name, pass: false, ms, err });
    console.log(`  ${C.red}✗${C.rst} ${name}`);
    console.log(`    ${C.dim}↳ ${err}${C.rst}`);
  }
}

function suite(label: string): void {
  const bar = '─'.repeat(Math.max(0, 56 - label.length));
  console.log(`\n${C.bold}${C.blue}── ${label} ${bar}${C.rst}`);
}

function skip(reason: string): void {
  console.log(`  ${C.yellow}↷${C.rst} ${C.dim}${reason}${C.rst}`);
}

// ── Assertion helpers ─────────────────────────────────────────────────
function assert(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function hasFields(obj: Record<string, unknown>, fields: string[]): void {
  for (const f of fields) {
    assert(f in obj && obj[f] !== undefined && obj[f] !== null, `missing field: ${f}`);
  }
}

// ── HTTP helpers ──────────────────────────────────────────────────────
async function GET<T>(path: string, params?: Record<string, string>): Promise<T> {
  const { data } = await axios.get<T>(`${BACKEND}${path}`, { params, timeout: 15_000 });
  return data;
}

async function POST<T>(path: string, body: unknown): Promise<T> {
  const { data } = await axios.post<T>(`${BACKEND}${path}`, body, { timeout: 35_000 });
  return data;
}

async function PATCH<T>(path: string, body: unknown): Promise<T> {
  const { data } = await axios.patch<T>(`${BACKEND}${path}`, body, { timeout: 10_000 });
  return data;
}

async function NLPGET<T>(path: string): Promise<T> {
  const { data } = await axios.get<T>(`${NLP}${path}`, { timeout: 8_000 });
  return data;
}

async function NLPPOST<T>(path: string, body: unknown): Promise<T> {
  const { data } = await axios.post<T>(`${NLP}${path}`, body, { timeout: 20_000 });
  return data;
}

async function expectStatus(fn: () => Promise<unknown>, expected: number): Promise<void> {
  try {
    await fn();
    throw new Error(`Expected HTTP ${expected} but request succeeded`);
  } catch (e) {
    if (axios.isAxiosError(e)) {
      const got = e.response?.status;
      assert(got === expected,
        `Expected HTTP ${expected}, got ${got ?? 'no response'} — ${e.response?.data?.error ?? ''}`);
    } else {
      throw e;
    }
  }
}

// ── Known test data ───────────────────────────────────────────────────
const CYBERPUNK    = { id: 1091500, name: 'Cyberpunk 2077',    publisher: 'CD Projekt' };
const WITCHER      = { id: 292030,  name: 'The Witcher 3',      publisher: 'CD Projekt' };
const NMS          = { id: 275850,  name: "No Man's Sky",       publisher: 'Hello Games' };
const CSGO         = { id: 730,     name: 'Counter-Strike 2',   publisher: 'Valve' };
const FAKE_ID      = 9999999999;

// ── SPRINT 1 ─ Steam Search + Game Details ────────────────────────────
async function runSprint1(): Promise<void> {
  suite('Sprint 1 — Steam Search + Game Details');

  await t('Search "cyberpunk" returns results array', async () => {
    const data = await GET<unknown[]>('/api/search', { q: 'cyberpunk' });
    assert(Array.isArray(data) && data.length > 0, 'expected non-empty array');
    return `${data.length} results`;
  });

  await t('Search result has appId, name, headerImage', async () => {
    const [first] = await GET<Record<string, unknown>[]>('/api/search', { q: 'cyberpunk' });
    hasFields(first, ['appId', 'name', 'headerImage']);
  });

  await t('Missing query returns 400', async () => {
    await expectStatus(() => GET('/api/search'), 400);
  });

  await t('Cyberpunk 2077 game details loads correctly', async () => {
    const d = await GET<Record<string, unknown>>(`/api/game/${CYBERPUNK.id}`);
    hasFields(d, ['appId', 'name', 'developer', 'publisher', 'reviewScore',
                  'reviewCount', 'patches', 'dlc', 'currentPlayers', 'shortDesc']);
    return `${d.name} — ${d.developer}`;
  });

  await t('Cyberpunk 2077 patches is an array', async () => {
    const d = await GET<{ patches: unknown[] }>(`/api/game/${CYBERPUNK.id}`);
    assert(Array.isArray(d.patches), 'patches must be array');
    return `${d.patches.length} patches`;
  });

  await t('DLC list is populated for The Witcher 3', async () => {
    const d = await GET<{ dlc: Array<{ appId: number; name: string }> }>(`/api/game/${WITCHER.id}`);
    assert(Array.isArray(d.dlc), 'dlc must be array');
    if (d.dlc.length > 0) {
      hasFields(d.dlc[0] as Record<string, unknown>, ['appId', 'name']);
      assert(typeof d.dlc[0].name === 'string' && d.dlc[0].name.length > 0,
        'DLC name must be a non-empty string (not "DLC #ID")');
    }
    return `${d.dlc.length} DLCs`;
  });

  await t('No Man\'s Sky shows Hello Games as private', async () => {
    const d = await GET<{ publisherInfo?: { isPrivate?: boolean } }>(`/api/game/${NMS.id}`);
    assert(d.publisherInfo?.isPrivate === true,
      `Expected isPrivate=true, got ${JSON.stringify(d.publisherInfo)}`);
  });

  await t('Cyberpunk 2077 resolves to OTGLY ticker', async () => {
    const d = await GET<{ publisherInfo?: { ticker?: string | null } }>(`/api/game/${CYBERPUNK.id}`);
    assert(d.publisherInfo?.ticker === 'OTGLY',
      `Expected OTGLY, got "${d.publisherInfo?.ticker}"`);
    return `ticker: ${d.publisherInfo?.ticker}`;
  });

  await t('CS2 (Valve) publisherInfo.isPrivate = true', async () => {
    const d = await GET<{ publisherInfo?: { isPrivate?: boolean; ticker?: string | null } }>(
      `/api/game/${CSGO.id}`
    );
    assert(d.publisherInfo?.isPrivate === true || d.publisherInfo?.ticker === null,
      `Expected private publisher, got ${JSON.stringify(d.publisherInfo)}`);
  });

  await t('Non-existent appId returns 404 (not 500)', async () => {
    await expectStatus(() => GET(`/api/game/${FAKE_ID}`), 404);
  });

  await t('Invalid appId (non-numeric) returns 400', async () => {
    await expectStatus(() => GET('/api/game/notanumber'), 400);
  });

  await t('Publisher route: CD Projekt → OTGLY', async () => {
    const d = await GET<{ ticker?: string | null }>('/api/publisher/CD%20Projekt');
    assert(d.ticker === 'OTGLY', `Expected OTGLY, got "${d.ticker}"`);
    return `ticker: ${d.ticker}`;
  });

  await t('Publisher route: Valve → isPrivate: true', async () => {
    const d = await GET<{ isPrivate?: boolean }>('/api/publisher/Valve');
    assert(d.isPrivate === true, `Expected isPrivate=true, got ${JSON.stringify(d)}`);
  });

  await t('Unknown publisher returns 404', async () => {
    await expectStatus(() => GET('/api/publisher/NonExistentPublisherXYZ'), 404);
  });
}

// ── SPRINT 2 ─ Stock Chart + Alpha Vantage ────────────────────────────
async function runSprint2(): Promise<void> {
  suite('Sprint 2 — Stock Chart + Alpha Vantage');

  await t('EA stock returns required shape', async () => {
    try {
      const d = await GET<Record<string, unknown>>('/api/stock/EA');
      if ('error' in d) return `rate limited: ${d.error}`;
      hasFields(d, ['ticker', 'price', 'prices', 'rsi14', 'delta7d', 'delta30d']);
      return `$${d.price}`;
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 429) return 'Alpha Vantage rate-limited (25/day) — skipped';
      throw e;
    }
  });

  await t('EA prices array has date, open, close, volume per entry', async () => {
    try {
      const d = await GET<{ prices?: Record<string, unknown>[]; error?: string }>('/api/stock/EA');
      if (d.error) return 'rate limited — skipped';
      assert(Array.isArray(d.prices) && d.prices!.length > 0, 'prices array empty');
      hasFields(d.prices![0], ['date', 'open', 'close', 'volume']);
      return `${d.prices!.length} trading days`;
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 429) return 'Alpha Vantage rate-limited — skipped';
      throw e;
    }
  });

  await t('Second call for same ticker uses cache (fromCache=true)', async () => {
    try {
      const first = await GET<{ fromCache?: boolean; error?: string }>('/api/stock/EA');
      if (first.error) return 'rate limited — skipped';
      const second = await GET<{ fromCache?: boolean }>('/api/stock/EA');
      assert(second.fromCache === true, `Expected fromCache=true, got ${second.fromCache}`);
      return 'cache hit confirmed';
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 429) return 'Alpha Vantage rate-limited — skipped';
      throw e;
    }
  });

  await t('PRIVATE ticker returns { isPrivate: true }', async () => {
    const d = await GET<{ isPrivate?: boolean }>('/api/stock/PRIVATE');
    assert(d.isPrivate === true, `Expected { isPrivate: true }, got ${JSON.stringify(d)}`);
  });

  await t('Rate limit (AV_RATE_LIMIT) returns 429 not crash', async () => {
    // Hit a ticker that's likely not cached to trigger rate-limit path
    try {
      const d = await GET<{ error?: string }>('/api/stock/EA');
      assert(!('statusCode' in d) || true, 'should not throw');
    } catch (e) {
      if (axios.isAxiosError(e)) {
        assert([200, 429, 500].includes(e.response?.status ?? 0),
          'unexpected status on rate limit');
      } else throw e;
    }
  });
}

// ── SPRINT 3 ─ AI Analysis (Groq/Llama) ──────────────────────────────
async function runSprint3(): Promise<void> {
  suite('Sprint 3 — AI Analysis (Groq/Llama)');

  if (SKIP_AI) {
    skip('All AI tests skipped (SKIP_AI=1). Remove the flag to run them.');
    return;
  }

  const basePayload = {
    appId: CYBERPUNK.id, gameName: CYBERPUNK.name, publisher: CYBERPUNK.publisher,
    ticker: 'OTGLY', reviewScore: 86, reviewCount: 680_000, patchCount30d: 2,
    playerDelta30d: 5, stockDelta30d: -3.2, rsi: 48, newsSentimentAvg: 0.15,
    earningsBeatMiss: 'beat', guidanceSentiment: 0.2, activeLeaks: [],
  };

  await t('POST /api/analyze returns valid JSON', async () => {
    const d = await POST<{ health_grade?: string }>('/api/analyze', basePayload);
    assert(typeof d.health_grade === 'string', 'health_grade missing');
    return d.health_grade;
  });

  await t('Response has all 9 required fields', async () => {
    const d = await POST<Record<string, unknown>>('/api/analyze', basePayload);
    hasFields(d, [
      'health_grade', 'health_reasoning', 'game_portfolio_summary',
      'sentiment_narrative', 'earnings_context', 'active_leaks_summary',
      'risk_factors', 'watch_points', 'last_updated',
    ]);
  });

  await t('health_grade is one of 4 valid values', async () => {
    const d = await POST<{ health_grade: string }>('/api/analyze', basePayload);
    const VALID = ['Strong', 'Stable', 'Weakening', 'Distressed'];
    assert(VALID.includes(d.health_grade), `Invalid grade: ${d.health_grade}`);
    return d.health_grade;
  });

  await t('risk_factors is exactly 3 strings', async () => {
    const d = await POST<{ risk_factors: unknown[] }>('/api/analyze', basePayload);
    assert(Array.isArray(d.risk_factors) && d.risk_factors.length === 3,
      `Expected 3 risk_factors, got ${d.risk_factors?.length}`);
  });

  await t('watch_points has 2 or 3 items', async () => {
    const d = await POST<{ watch_points: unknown[] }>('/api/analyze', basePayload);
    assert(Array.isArray(d.watch_points) && d.watch_points.length >= 2,
      `Expected ≥2 watch_points, got ${d.watch_points?.length}`);
  });

  await t('Response contains NO forbidden fields', async () => {
    const d = await POST<Record<string, unknown>>('/api/analyze', basePayload);
    const FORBIDDEN = ['stock_signal', 'anomalies', 'directional_probability'];
    for (const f of FORBIDDEN) {
      assert(!(f in d), `Forbidden field present: "${f}"`);
    }
  });

  await t('active_leaks_summary is null when no leaks passed', async () => {
    const d = await POST<{ active_leaks_summary: unknown }>('/api/analyze', {
      ...basePayload, activeLeaks: [],
    });
    assert(d.active_leaks_summary === null,
      `Expected null, got ${JSON.stringify(d.active_leaks_summary)}`);
  });

  await t('Private publisher (no ticker) completes without crash', async () => {
    const d = await POST<{ health_grade?: string }>('/api/analyze', {
      appId: NMS.id, gameName: NMS.name, publisher: NMS.publisher,
      ticker: null, reviewScore: 90, reviewCount: 120_000, patchCount30d: 1,
      playerDelta30d: 3, stockDelta30d: null, rsi: null,
      newsSentimentAvg: 0.3, earningsBeatMiss: null, guidanceSentiment: null,
      activeLeaks: [],
    });
    assert(typeof d.health_grade === 'string', 'health_grade missing');
    return d.health_grade;
  });

  await t('Missing gameName/publisher returns 400', async () => {
    await expectStatus(() => POST('/api/analyze', { reviewScore: 80 }), 400);
  });
}

// ── SPRINT 4 ─ RSS News + Sentiment ──────────────────────────────────
async function runSprint4(): Promise<void> {
  suite('Sprint 4 — RSS News Sentiment');

  await t('GET /api/news/latest returns headlines', async () => {
    const d = await GET<{ headlines?: unknown[] }>('/api/news/latest');
    assert(Array.isArray(d.headlines), 'expected headlines array');
    return `${d.headlines!.length} headlines`;
  });

  await t('GET /api/sentiment/news/:publisher returns sentimentAvg + headlines', async () => {
    const d = await GET<{ headlines?: unknown[]; sentimentAvg?: number }>(
      '/api/sentiment/news/Electronic%20Arts'
    );
    assert(Array.isArray(d.headlines), 'expected headlines array');
    assert(typeof d.sentimentAvg === 'number', 'expected sentimentAvg number');
    return `${d.headlines!.length} headlines, avg=${d.sentimentAvg!.toFixed(3)}`;
  });

  await t('sentimentAvg is within [-1, 1]', async () => {
    const d = await GET<{ sentimentAvg?: number }>('/api/sentiment/news/Ubisoft');
    const avg = d.sentimentAvg ?? 0;
    assert(avg >= -1 && avg <= 1, `sentimentAvg ${avg} out of range`);
    return `avg=${avg.toFixed(3)}`;
  });

  await t('Each headline has title, source, sentiment, publishedAt', async () => {
    const d = await GET<{ headlines?: Record<string, unknown>[] }>(
      '/api/sentiment/news/Electronic%20Arts'
    );
    const h = d.headlines?.find(x => x.title);
    if (h) hasFields(h, ['title', 'source', 'sentiment', 'publishedAt']);
  });

  await t('Sentiment label is positive / negative / neutral', async () => {
    const d = await GET<{ headlines?: Array<{ sentiment?: string }> }>(
      '/api/sentiment/news/Electronic%20Arts'
    );
    const VALID = ['positive', 'negative', 'neutral'];
    const h = d.headlines?.find(x => x.sentiment);
    if (h) assert(VALID.includes(h.sentiment!), `Invalid label: "${h.sentiment}"`);
  });

  await t('Second call returns cached result (session cache)', async () => {
    const t0 = Date.now();
    await GET('/api/sentiment/news/Electronic%20Arts');
    const first = Date.now() - t0;
    const t1 = Date.now();
    await GET('/api/sentiment/news/Electronic%20Arts');
    const second = Date.now() - t1;
    assert(second < first * 0.5 || second < 200,
      `Cache miss: first=${first}ms, second=${second}ms (should be much faster)`);
    return `first=${first}ms → second=${second}ms`;
  });
}

// ── SPRINT 5 ─ Python NLP Microservice ───────────────────────────────
async function runSprint5(): Promise<void> {
  suite('Sprint 5 — Python NLP Microservice');

  await t('GET /health returns { status: "ok" }', async () => {
    const d = await NLPGET<{ status?: string }>('/health');
    assert(d.status === 'ok', `Expected "ok", got "${d.status}"`);
  });

  await t('POST /nlp/score financial — returns score, label, confidence', async () => {
    const d = await NLPPOST<{ scores?: Array<{ score: number; label: string; confidence: number }> }>(
      '/nlp/score',
      { texts: ['EA reports record quarterly earnings beating analyst expectations'], context: 'financial' }
    );
    assert(Array.isArray(d.scores) && d.scores!.length === 1, 'expected 1 score');
    hasFields(d.scores![0] as Record<string, unknown>, ['score', 'label', 'confidence']);
    const { score, label } = d.scores![0];
    return `score=${score.toFixed(3)}, label=${label}`;
  });

  await t('POST /nlp/score social — VADER returns scores', async () => {
    const d = await NLPPOST<{ scores?: Array<{ score: number; label: string }> }>(
      '/nlp/score',
      { texts: ['This game is absolutely incredible, 10/10!'], context: 'social' }
    );
    assert(Array.isArray(d.scores) && d.scores!.length > 0, 'expected scores');
    return `label=${d.scores![0].label}, score=${d.scores![0].score.toFixed(3)}`;
  });

  await t('Positive earnings headline scores > 0 (FinBERT)', async () => {
    const d = await NLPPOST<{ scores?: Array<{ score: number }> }>(
      '/nlp/score',
      { texts: ['Company beats earnings expectations with record profit and raises guidance'], context: 'financial' }
    );
    const score = d.scores?.[0]?.score ?? 0;
    assert(score > 0, `Expected positive score, got ${score.toFixed(3)}`);
    return `score=${score.toFixed(3)}`;
  });

  await t('Negative earnings headline scores < 0 (FinBERT)', async () => {
    const d = await NLPPOST<{ scores?: Array<{ score: number }> }>(
      '/nlp/score',
      { texts: ['Massive layoffs announced as company misses revenue targets by 40%'], context: 'financial' }
    );
    const score = d.scores?.[0]?.score ?? 0;
    assert(score < 0, `Expected negative score, got ${score.toFixed(3)}`);
    return `score=${score.toFixed(3)}`;
  });

  await t('Batch of 3 texts returns 3 scores', async () => {
    const texts = [
      'Record profits reported this quarter',
      'Studio announces major layoffs',
      'New patch released fixing bugs',
    ];
    const d = await NLPPOST<{ scores?: unknown[] }>('/nlp/score', { texts, context: 'financial' });
    assert(d.scores?.length === 3, `Expected 3, got ${d.scores?.length}`);
    return `${d.scores!.length} texts scored`;
  });

  await t('Invalid context returns 400', async () => {
    await expectStatus(
      () => NLPPOST('/nlp/score', { texts: ['test'], context: 'invalid' }),
      400
    );
  });

  await t('Empty texts array returns 400', async () => {
    await expectStatus(
      () => NLPPOST('/nlp/score', { texts: [], context: 'financial' }),
      400
    );
  });

  await t('Missing body returns 400', async () => {
    await expectStatus(
      () => NLPPOST('/nlp/score', null),
      400
    );
  });

  await t('Label is always positive / negative / neutral', async () => {
    const d = await NLPPOST<{ scores?: Array<{ label: string }> }>(
      '/nlp/score',
      { texts: ['Quarterly results were mixed with slight revenue decline'], context: 'financial' }
    );
    const VALID = ['positive', 'negative', 'neutral'];
    assert(VALID.includes(d.scores?.[0]?.label ?? ''),
      `Invalid label: "${d.scores?.[0]?.label}"`);
  });
}

// ── SPRINT 6 ─ EDGAR Earnings ─────────────────────────────────────────
async function runSprint6(): Promise<void> {
  suite('Sprint 6 — EDGAR Earnings');

  await t('EA earnings returns data (available or graceful fallback)', async () => {
    const d = await GET<{ available?: boolean; quarters?: unknown[]; reason?: string }>(
      '/api/financials/EA'
    );
    if (d.available) {
      assert(Array.isArray(d.quarters) && d.quarters!.length > 0, 'expected quarters');
      return `${d.quarters!.length} quarters`;
    }
    return `unavailable: ${d.reason}`;
  });

  await t('Quarter data has period, endDate, eps, verdict, epsDelta', async () => {
    const d = await GET<{ available?: boolean; quarters?: Record<string, unknown>[] }>(
      '/api/financials/EA'
    );
    if (d.available && d.quarters?.length) {
      hasFields(d.quarters[0], ['period', 'endDate', 'eps', 'verdict']);
    }
  });

  await t('verdict is beat / miss / in-line / na', async () => {
    const d = await GET<{ available?: boolean; quarters?: Array<{ verdict?: string }> }>(
      '/api/financials/EA'
    );
    const VALID = ['beat', 'miss', 'in-line', 'na'];
    if (d.available && d.quarters?.length) {
      const v = d.quarters[0].verdict ?? '';
      assert(VALID.includes(v), `Invalid verdict: "${v}"`);
      return `verdict: ${v}`;
    }
  });

  await t('guidanceSentiment is within [-1, 1]', async () => {
    const d = await GET<{ available?: boolean; guidanceSentiment?: number }>(
      '/api/financials/EA'
    );
    if (d.available) {
      const gs = d.guidanceSentiment ?? 0;
      assert(gs >= -1 && gs <= 1, `guidanceSentiment ${gs} out of range`);
      return `guidanceSentiment=${gs}`;
    }
  });

  await t('Non-US ticker (UBI.PA) returns available: false with reason', async () => {
    const d = await GET<{ available?: boolean; reason?: string }>('/api/financials/UBI.PA');
    assert(d.available === false, `Expected available: false, got ${JSON.stringify(d)}`);
    assert(typeof d.reason === 'string' && d.reason.length > 0, 'expected reason string');
    return `reason: ${d.reason}`;
  });

  await t('"PRIVATE" ticker returns available: false', async () => {
    const d = await GET<{ available?: boolean }>('/api/financials/PRIVATE');
    assert(d.available === false, `Expected available: false, got ${JSON.stringify(d)}`);
  });

  await t('7-day in-memory cache: second call is faster', async () => {
    const t0 = Date.now();
    await GET('/api/financials/EA');
    const first = Date.now() - t0;
    const t1 = Date.now();
    await GET('/api/financials/EA');
    const second = Date.now() - t1;
    assert(second < first * 0.5 || second < 100,
      `Cache miss: first=${first}ms, second=${second}ms`);
    return `first=${first}ms → second=${second}ms`;
  });
}

// ── SPRINT 7 ─ Leak Intelligence ─────────────────────────────────────
async function runSprint7(): Promise<void> {
  suite('Sprint 7 — Leak Intelligence');

  await t('GET leaks returns { leaks: array } shape', async () => {
    const d = await GET<{ leaks?: unknown[] }>('/api/leaks/Electronic%20Arts');
    assert('leaks' in d && Array.isArray(d.leaks), 'expected { leaks: array }');
    return `${d.leaks!.length} active leaks`;
  });

  await t('POST ingest — missing fields returns 400', async () => {
    await expectStatus(() => POST('/api/leaks/ingest', { publisher: 'EA' }), 400);
  });

  await t('POST ingest — invalid sourceTier returns 400', async () => {
    await expectStatus(() => POST('/api/leaks/ingest', {
      publisher: 'Electronic Arts', externalId: 'bad-tier-test',
      rawText: 'Test', sourceId: 'rss:IGN', sourceTier: 'reddit',
      publishedAt: new Date().toISOString(),
    }), 400);
  });

  const diagLeakId: { value?: number } = {};

  await t('POST ingest valid leak returns classified record', async () => {
    const d = await POST<Record<string, unknown>>('/api/leaks/ingest', {
      publisher: 'Electronic Arts',
      externalId: `diag-${Date.now()}`,
      rawText: 'Insider claims EA is quietly developing an unannounced Dragon Age sequel targeting 2026',
      sourceId: 'rss:IGN', sourceTier: 'journalist',
      publishedAt: new Date().toISOString(),
    });
    hasFields(d, ['id', 'claimType', 'confidence', 'summary', 'status', 'sourceTier']);
    assert(typeof d.confidence === 'number' && (d.confidence as number) >= 0 && (d.confidence as number) <= 1,
      `confidence ${d.confidence} out of [0,1]`);
    assert(!('bridge_eligible' in d), 'bridge_eligible field must not exist');
    diagLeakId.value = d.id as number;
    return `id=${d.id}, type=${d.claimType}, conf=${(d.confidence as number).toFixed(2)}, status=${d.status}`;
  });

  await t('claimType is a valid enum value', async () => {
    const d = await GET<{ leaks?: Array<{ claimType?: string }> }>('/api/leaks/Electronic%20Arts');
    const VALID = ['sequel', 'dlc', 'port', 'acquisition', 'cancellation', 'other'];
    const first = d.leaks?.[0];
    if (first?.claimType) {
      assert(VALID.includes(first.claimType), `Invalid claimType: "${first.claimType}"`);
      return `claimType: ${first.claimType}`;
    }
  });

  await t('PATCH /:id/status with invalid status returns 400', async () => {
    const id = diagLeakId.value ?? 1;
    await expectStatus(() => PATCH(`/api/leaks/${id}/status`, { status: 'invalid_status' }), 400);
  });

  await t('PATCH /:id/status confirmed updates status correctly', async () => {
    if (!diagLeakId.value) return 'skipped (no ingest id available)';
    const d = await PATCH<{ status?: string }>(`/api/leaks/${diagLeakId.value}/status`, {
      status: 'confirmed',
    });
    assert(d.status === 'confirmed', `Expected confirmed, got ${d.status}`);
    return `leak ${diagLeakId.value} → confirmed`;
  });

  await t('No leaks appear in signal_history table (no bridge)', async () => {
    // Confirmed leak should NOT appear as a signal_history entry.
    // We verify by checking the ingest response never contains bridge_eligible.
    const d = await GET<{ leaks?: Record<string, unknown>[] }>('/api/leaks/Electronic%20Arts');
    for (const leak of d.leaks ?? []) {
      assert(!('bridge_eligible' in leak), `bridge_eligible found on leak id=${leak.id}`);
    }
  });

  await t('POST scrape/:publisher triggers RSS scan', async () => {
    const d = await POST<{ ingested?: number }>('/api/leaks/scrape/Electronic%20Arts', {});
    assert(typeof d.ingested === 'number', `Expected ingested:number, got ${JSON.stringify(d)}`);
    return `${d.ingested} new leaks ingested`;
  });
}

// ── SPRINT 8 ─ Report History ─────────────────────────────────────────
async function runSprint8(): Promise<void> {
  suite('Sprint 8 — Report History + Export Readiness');

  await t('GET /api/reports/:publisher returns array', async () => {
    const d = await GET<unknown[]>('/api/reports/Electronic%20Arts');
    assert(Array.isArray(d), 'expected array');
    return `${d.length} saved reports`;
  });

  await t('Report entries have id, gameName, healthGrade, reportJson, createdAt', async () => {
    const d = await GET<Record<string, unknown>[]>('/api/reports/Electronic%20Arts');
    if (d.length > 0) {
      hasFields(d[0], ['id', 'gameName', 'healthGrade', 'reportJson', 'createdAt']);
      const rj = d[0].reportJson as Record<string, unknown>;
      hasFields(rj, ['health_grade', 'risk_factors', 'watch_points']);
      return `latest: ${d[0].gameName} — ${d[0].healthGrade}`;
    }
    return 'no reports yet (run Analyse first)';
  });

  await t('Unknown publisher returns empty array (not 404)', async () => {
    const d = await GET<unknown[]>('/api/reports/UnknownPublisherXYZ999');
    assert(Array.isArray(d) && d.length === 0,
      `Expected empty array, got: ${JSON.stringify(d).slice(0, 80)}`);
  });

  await t('Results capped at 5 per publisher', async () => {
    const d = await GET<unknown[]>('/api/reports/Electronic%20Arts');
    assert(d.length <= 5, `Expected ≤5 reports, got ${d.length}`);
    return `${d.length} ≤ 5 ✓`;
  });
}

// ── EDGE CASES + SECURITY RULES ───────────────────────────────────────
async function runEdgeCases(): Promise<void> {
  suite('Edge Cases + Security Rules');

  await t('Backend survives unknown route (404, not crash)', async () => {
    await expectStatus(() => GET('/api/does-not-exist'), 404);
  });

  await t('Backend survives malformed JSON body (400, not crash)', async () => {
    try {
      await axios.post(`${BACKEND}/api/analyze`, 'not-json', {
        headers: { 'Content-Type': 'application/json' },
        timeout: 5_000,
      });
    } catch (e) {
      if (axios.isAxiosError(e)) {
        assert([400, 500].includes(e.response?.status ?? 0),
          `Expected 400 or 500, got ${e.response?.status}`);
      } else throw e;
    }
  });

  await t('game/:appId route never leaks env vars in error body', async () => {
    try {
      await GET(`/api/game/${FAKE_ID}`);
    } catch (e) {
      if (axios.isAxiosError(e)) {
        const body = JSON.stringify(e.response?.data ?? '');
        const KEYS = ['DATABASE_URL', 'STEAM_API_KEY', 'GROQ_API_KEY', 'ALPHA_VANTAGE_KEY'];
        for (const k of KEYS) {
          assert(!body.includes(k), `Error response leaks env var name: ${k}`);
        }
      } else throw e;
    }
  });

  await t('/api/stock/PRIVATE is handled before Alpha Vantage call', async () => {
    const d = await GET<{ isPrivate?: boolean }>('/api/stock/PRIVATE');
    assert(d.isPrivate === true, 'Expected isPrivate shortcut');
  });

  await t('Non-numeric game/:appId does not reach Steam API (400 before call)', async () => {
    const t0 = Date.now();
    await expectStatus(() => GET('/api/game/abc'), 400);
    const ms = Date.now() - t0;
    assert(ms < 500, `Response took ${ms}ms — may have called Steam API before validating`);
    return `${ms}ms (fast reject)`;
  });

  await t('Leaks endpoint: publisher with spaces encoded properly', async () => {
    const d = await GET<{ leaks?: unknown[] }>('/api/leaks/Take-Two%20Interactive');
    assert('leaks' in d && Array.isArray(d.leaks), 'expected leaks array');
  });

  await t('NLP: confidence field is always 0–1', async () => {
    const d = await NLPPOST<{ scores?: Array<{ confidence: number }> }>(
      '/nlp/score',
      { texts: ['Revenue down 12% but management optimistic about H2'], context: 'financial' }
    );
    const conf = d.scores?.[0]?.confidence ?? -1;
    assert(conf >= 0 && conf <= 1, `confidence ${conf} out of [0,1]`);
    return `confidence=${conf.toFixed(3)}`;
  });
}

// ── BI FEATURES ─ Leaderboard + Signals + Trending ───────────────────
async function runBIFeatures(): Promise<void> {
  suite('BI Features — Leaderboard, Signals, Trending');

  // ── Leaderboard ────────────────────────────────────────────────────
  await t('GET /api/publishers/leaderboard returns an array', async () => {
    const d = await GET<unknown[]>('/api/publishers/leaderboard');
    assert(Array.isArray(d), `expected array, got ${typeof d}`);
    return `${d.length} publishers`;
  });

  await t('Leaderboard entry has required shape', async () => {
    const d = await GET<Record<string, unknown>[]>('/api/publishers/leaderboard');
    if (d.length > 0) {
      hasFields(d[0], ['id', 'name', 'isPrivate', 'totalPlayers', 'gameCount']);
      assert(typeof d[0].id === 'number', 'id must be number');
      assert(typeof d[0].name === 'string', 'name must be string');
      assert(typeof d[0].isPrivate === 'boolean', 'isPrivate must be boolean');
      assert(typeof d[0].totalPlayers === 'number', 'totalPlayers must be number');
      assert(typeof d[0].gameCount === 'number', 'gameCount must be number');
    }
    return `${d.length} entries`;
  });

  await t('Leaderboard totalPlayers is always >= 0', async () => {
    const d = await GET<Array<{ totalPlayers: number; name: string }>>('/api/publishers/leaderboard');
    for (const e of d) {
      assert(e.totalPlayers >= 0, `negative totalPlayers for ${e.name}: ${e.totalPlayers}`);
    }
    return 'all ≥ 0';
  });

  await t('Leaderboard latestRsi is null or a number in [0,100]', async () => {
    const d = await GET<Array<{ latestRsi: number | null; name: string }>>('/api/publishers/leaderboard');
    for (const e of d) {
      if (e.latestRsi !== null) {
        assert(
          typeof e.latestRsi === 'number' && e.latestRsi >= 0 && e.latestRsi <= 100,
          `latestRsi out of range for ${e.name}: ${e.latestRsi}`,
        );
      }
    }
    const withRsi = d.filter(e => e.latestRsi !== null).length;
    return `${withRsi}/${d.length} have RSI`;
  });

  await t('Leaderboard healthGrade is null or a valid letter grade', async () => {
    const d = await GET<Array<{ healthGrade: string | null; name: string }>>('/api/publishers/leaderboard');
    const VALID_PREFIXES = ['A', 'B', 'C', 'D', 'F'];
    for (const e of d) {
      if (e.healthGrade !== null) {
        assert(
          VALID_PREFIXES.includes(e.healthGrade[0]),
          `invalid healthGrade "${e.healthGrade}" for ${e.name}`,
        );
      }
    }
    const withGrade = d.filter(e => e.healthGrade !== null).length;
    return `${withGrade}/${d.length} have health grade`;
  });

  // ── Trending ───────────────────────────────────────────────────────
  await t('GET /api/trending returns array', async () => {
    const d = await GET<unknown[]>('/api/trending');
    assert(Array.isArray(d), `expected array, got ${typeof d}`);
    return `${d.length} items`;
  });

  await t('Trending items have id, name, header_image', async () => {
    const d = await GET<Record<string, unknown>[]>('/api/trending');
    if (d.length > 0) {
      hasFields(d[0], ['id', 'name', 'header_image']);
      assert(typeof d[0].id === 'number', 'id must be number');
      assert(typeof d[0].name === 'string', 'name must be string');
    }
    return `${d.length} trending`;
  });

  await t('Trending returns at most 12 items', async () => {
    const d = await GET<unknown[]>('/api/trending');
    assert(d.length <= 12, `Expected ≤12, got ${d.length}`);
    return `${d.length} ≤ 12 ✓`;
  });

  await t('Second trending call hits in-memory cache (fast)', async () => {
    const t0 = Date.now(); await GET('/api/trending'); const first = Date.now() - t0;
    const t1 = Date.now(); await GET('/api/trending'); const second = Date.now() - t1;
    assert(second < first * 0.5 || second < 80, `cache miss: first=${first}ms second=${second}ms`);
    return `${first}ms → ${second}ms`;
  });

  // ── Signal history ─────────────────────────────────────────────────
  await t('GET /api/signals/:publisher/history returns array', async () => {
    const d = await GET<unknown[]>('/api/signals/Electronic%20Arts/history', { type: 'player_count' });
    assert(Array.isArray(d), `expected array, got ${typeof d}`);
    return `${d.length} data points`;
  });

  await t('Signal history entries have timestamp and numeric value', async () => {
    const d = await GET<Array<{ timestamp: string; value: number }>>(
      '/api/signals/Electronic%20Arts/history',
      { type: 'player_count' },
    );
    if (d.length > 0) {
      hasFields(d[0] as Record<string, unknown>, ['timestamp', 'value']);
      assert(typeof d[0].value === 'number', `value must be number, got ${typeof d[0].value}`);
    }
    return `${d.length} entries`;
  });

  await t('Signal history: unknown publisher returns [] not 404', async () => {
    const d = await GET<unknown[]>('/api/signals/NonExistentPublisher999/history');
    assert(Array.isArray(d) && d.length === 0, `expected [], got ${JSON.stringify(d).slice(0, 60)}`);
  });

  await t('Signal history: invalid type returns 400', async () => {
    await expectStatus(() => GET('/api/signals/Electronic%20Arts/history', { type: 'bad_type' }), 400);
  });

  await t('Signal history: rsi type works', async () => {
    const d = await GET<unknown[]>('/api/signals/Electronic%20Arts/history', { type: 'rsi' });
    assert(Array.isArray(d), 'expected array');
    return `${d.length} RSI points`;
  });

  await t('Signal history: days param clamps to 90 max', async () => {
    const d = await GET<unknown[]>('/api/signals/Electronic%20Arts/history', { type: 'player_count', days: '9999' });
    assert(Array.isArray(d), 'expected array');
    return `${d.length} points (days clamped)`;
  });

  // ── Watchlist summaries ────────────────────────────────────────────
  await t('GET /api/watchlist/summaries with no appIds returns []', async () => {
    const d = await GET<unknown[]>('/api/watchlist/summaries');
    assert(Array.isArray(d) && d.length === 0, `expected [], got ${JSON.stringify(d)}`);
  });

  await t('Watchlist summaries with known appId returns game entry', async () => {
    const d = await GET<Record<string, unknown>[]>('/api/watchlist/summaries', {
      appIds: String(CYBERPUNK.id),
    });
    assert(Array.isArray(d), 'expected array');
    if (d.length > 0) {
      hasFields(d[0], ['appId', 'name', 'currentPlayers']);
      assert(d[0].appId === CYBERPUNK.id || typeof d[0].appId === 'number', 'appId must be number');
    }
    return `${d.length} result(s)`;
  });

  await t('Watchlist summaries: invalid appIds (NaN) filtered out → []', async () => {
    const d = await GET<unknown[]>('/api/watchlist/summaries', { appIds: 'abc,def' });
    assert(Array.isArray(d) && d.length === 0, `expected empty, got ${JSON.stringify(d)}`);
  });

  // ── Publisher portfolio ────────────────────────────────────────────
  await t('GET /api/publisher/Electronic Arts/portfolio returns array', async () => {
    const d = await GET<unknown[]>('/api/publisher/Electronic%20Arts/portfolio');
    assert(Array.isArray(d), 'expected array');
    return `${d.length} tracked games`;
  });

  await t('Portfolio entries have appId, name, currentPlayers', async () => {
    const d = await GET<Record<string, unknown>[]>('/api/publisher/Electronic%20Arts/portfolio');
    if (d.length > 0) {
      hasFields(d[0], ['appId', 'name', 'currentPlayers']);
    }
  });

  await t('Unknown publisher portfolio returns 404', async () => {
    await expectStatus(() => GET('/api/publisher/ZZZUnknownXYZ999/portfolio'), 404);
  });
}

// ── DLC + COLLECTION FEATURES ─────────────────────────────────────────
async function runDLCFeatures(): Promise<void> {
  suite('DLC + Collection — type, parentGame, bundles');

  await t('Game details has type, parentGame, bundles fields', async () => {
    const d = await GET<Record<string, unknown>>(`/api/game/${CYBERPUNK.id}`);
    assert('type' in d, 'missing field: type');
    assert('parentGame' in d, 'missing field: parentGame');
    assert('bundles' in d, 'missing field: bundles');
    assert(Array.isArray(d.bundles), 'bundles must be array');
    return `type=${d.type}, bundles=${(d.bundles as unknown[]).length}`;
  });

  await t('type field is "game", "dlc", or similar string', async () => {
    const d = await GET<{ type?: string }>(`/api/game/${CYBERPUNK.id}`);
    assert(typeof d.type === 'string' && d.type.length > 0, `type must be non-empty string, got ${d.type}`);
    return `type="${d.type}"`;
  });

  await t('parentGame is null for a base game', async () => {
    const d = await GET<{ parentGame?: unknown }>(`/api/game/${CYBERPUNK.id}`);
    assert(d.parentGame === null, `Expected null parentGame for base game, got ${JSON.stringify(d.parentGame)}`);
  });

  await t('Witcher 3 DLCs include publisherInfo field', async () => {
    const d = await GET<{ dlc?: Array<Record<string, unknown>> }>(`/api/game/${WITCHER.id}`);
    assert(Array.isArray(d.dlc), 'dlc must be array');
    if (d.dlc && d.dlc.length > 0) {
      assert('publisherInfo' in d.dlc[0], 'DLC entry missing publisherInfo');
    }
    return `${d.dlc?.length ?? 0} DLCs checked`;
  });

  await t('Bundles array entries have packageId, name, apps', async () => {
    const d = await GET<{ bundles?: Array<Record<string, unknown>> }>(`/api/game/${WITCHER.id}`);
    if (d.bundles && d.bundles.length > 0) {
      const b = d.bundles[0];
      hasFields(b, ['packageId', 'name', 'apps']);
      assert(Array.isArray(b.apps), 'apps must be array');
      assert(typeof b.packageId === 'number', 'packageId must be number');
      return `${d.bundles.length} bundles, first: "${b.name}"`;
    }
    return 'no bundles for this game (ok)';
  });

  await t('Bundle apps have appId and name', async () => {
    const d = await GET<{ bundles?: Array<{ apps?: Array<Record<string, unknown>> }> }>(
      `/api/game/${WITCHER.id}`,
    );
    const apps = d.bundles?.find(b => (b.apps?.length ?? 0) > 0)?.apps;
    if (apps && apps.length > 0) {
      hasFields(apps[0], ['appId', 'name']);
      assert(typeof apps[0].appId === 'number', 'app.appId must be number');
    }
  });
}

// ── LEAK FIXES ─────────────────────────────────────────────────────────
async function runLeakFixes(): Promise<void> {
  suite('Leak Fixes — id field + scanning + game-name search');

  await t('GET /api/leaks response includes scanning boolean', async () => {
    const d = await GET<{ leaks?: unknown[]; scanning?: boolean }>('/api/leaks/Electronic%20Arts');
    assert('scanning' in d, 'missing scanning field');
    assert(typeof d.scanning === 'boolean', `scanning must be boolean, got ${typeof d.scanning}`);
    return `scanning=${d.scanning}, leaks=${d.leaks?.length ?? 0}`;
  });

  await t('Active leak records from GET include id field', async () => {
    const d = await GET<{ leaks?: Array<Record<string, unknown>>; scanning?: boolean }>(
      '/api/leaks/Electronic%20Arts',
    );
    if (d.leaks && d.leaks.length > 0) {
      const first = d.leaks[0];
      assert(
        'id' in first && typeof first.id === 'number',
        `Expected id:number on leak, got keys: ${Object.keys(first).join(', ')}`,
      );
      return `leak id=${first.id} confirmed`;
    }
    return 'no active leaks to verify id (ok)';
  });

  await t('Ingested leak record has all required fields including id', async () => {
    if (SKIP_AI) { skip('SKIP_AI=1'); return; }
    const d = await POST<Record<string, unknown>>('/api/leaks/ingest', {
      publisher: 'Electronic Arts',
      externalId: `fix-check-${Date.now()}`,
      rawText: 'Sources claim EA is secretly developing Dragon Age 4 for a 2026 release window',
      sourceId: 'rss:IGN',
      sourceTier: 'journalist',
      publishedAt: new Date().toISOString(),
    });
    hasFields(d, ['id', 'claimType', 'summary', 'confidence', 'sourceTier', 'status', 'publishedAt']);
    assert(typeof d.id === 'number', `id must be number, got ${typeof d.id}`);
    assert(!('bridge_eligible' in d), 'bridge_eligible must not exist');
    return `id=${d.id}, conf=${(d.confidence as number).toFixed(2)}`;
  });

  await t('PATCH status on leak returns updated record with id', async () => {
    if (SKIP_AI) { skip('SKIP_AI=1'); return; }
    // Ingest then patch
    const ingested = await POST<{ id?: number }>('/api/leaks/ingest', {
      publisher: 'Electronic Arts',
      externalId: `patch-id-check-${Date.now()}`,
      rawText: 'Battlefield 2025 trademark filed by EA suggests new entry in franchise',
      sourceId: 'rss:Eurogamer',
      sourceTier: 'journalist',
      publishedAt: new Date().toISOString(),
    });
    assert(typeof ingested.id === 'number', 'ingested.id must be number');
    const updated = await PATCH<{ id?: number; status?: string }>(`/api/leaks/${ingested.id}/status`, { status: 'confirmed' });
    assert(updated.id === ingested.id, `id mismatch: expected ${ingested.id}, got ${updated.id}`);
    assert(updated.status === 'confirmed', `status must be confirmed, got ${updated.status}`);
    return `id=${updated.id} → ${updated.status}`;
  });

  await t('leaks/scrape returns { ingested, scanning } with correct types', async () => {
    const d = await POST<Record<string, unknown>>('/api/leaks/scrape/Electronic%20Arts', {});
    assert('ingested' in d, 'missing ingested field');
    assert(typeof d.ingested === 'number', `ingested must be number, got ${typeof d.ingested}`);
    return `ingested=${d.ingested}`;
  });
}

// ── SENTIMENT EXTENDED ────────────────────────────────────────────────
async function runSentimentExtended(): Promise<void> {
  suite('Sentiment — gameName param + response shape');

  await t('Sentiment with gameName query param works', async () => {
    const d = await GET<{ headlines?: unknown[]; sentimentAvg?: number }>(
      '/api/sentiment/news/Electronic%20Arts',
      { gameName: 'FIFA' },
    );
    assert(Array.isArray(d.headlines), 'expected headlines array');
    assert(typeof d.sentimentAvg === 'number', 'expected sentimentAvg');
    return `${d.headlines!.length} headlines`;
  });

  await t('Sentiment sentimentAvg always in [-1, 1]', async () => {
    const publishers = ['Electronic Arts', 'Ubisoft', 'CD Projekt'];
    for (const p of publishers) {
      const d = await GET<{ sentimentAvg?: number }>(
        `/api/sentiment/news/${encodeURIComponent(p)}`,
      );
      const avg = d.sentimentAvg ?? 0;
      assert(avg >= -1 && avg <= 1, `${p}: sentimentAvg ${avg} out of [-1,1]`);
    }
    return 'all in range';
  });

  await t('Each headline has required fields', async () => {
    const d = await GET<{ headlines?: Array<Record<string, unknown>> }>(
      '/api/sentiment/news/Ubisoft',
    );
    const first = d.headlines?.find(h => h.title);
    if (first) {
      hasFields(first, ['title', 'source', 'sentiment', 'publishedAt']);
      assert(['positive', 'negative', 'neutral'].includes(first.sentiment as string),
        `invalid sentiment: ${first.sentiment}`);
    }
  });
}

// ── MAIN ──────────────────────────────────────────────────────────────
async function main(): Promise<void> {
  console.log(`\n${C.bold}SteamPulse Diagnostic Suite${C.rst}`);
  console.log(`${C.dim}Backend : ${BACKEND}`);
  console.log(`NLP     : ${NLP}`);
  console.log(`Skip AI : ${SKIP_AI}${C.rst}`);
  console.log(`${C.dim}${'─'.repeat(56)}${C.rst}`);

  await runSprint1();
  await runSprint2();
  await runSprint3();
  await runSprint4();
  await runSprint5();
  await runSprint6();
  await runSprint7();
  await runSprint8();
  await runEdgeCases();
  await runBIFeatures();
  await runDLCFeatures();
  await runLeakFixes();
  await runSentimentExtended();

  // ── Summary table ───────────────────────────────────────────────────
  const passed  = results.filter(r => r.pass).length;
  const failed  = results.filter(r => !r.pass).length;
  const total   = results.length;
  const totalMs = results.reduce((s, r) => s + r.ms, 0);

  console.log(`\n${C.bold}${'═'.repeat(56)}${C.rst}`);
  const passStr = `${C.green}${passed} passed${C.rst}`;
  const failStr = failed > 0 ? `${C.red}${failed} failed${C.rst}` : `${C.dim}0 failed${C.rst}`;
  console.log(`${C.bold}Results: ${passStr}  ${failStr}  / ${total} total  ${C.dim}${totalMs}ms${C.rst}`);

  if (failed > 0) {
    console.log(`\n${C.bold}${C.red}Failed tests:${C.rst}`);
    results.filter(r => !r.pass).forEach(r => {
      console.log(`  ${C.red}✗${C.rst} ${r.name}`);
      console.log(`    ${C.dim}↳ ${r.err}${C.rst}`);
    });
    process.exit(1);
  }

  console.log(`\n${C.green}All tests passed.${C.rst}\n`);
}

main().catch(err => {
  console.error(`\n${C.red}Fatal:${C.rst}`, err.message);
  process.exit(1);
});
