import axios from 'axios';
import { EarningsData, EarningsAvailable, QuarterData, EarningsVerdict } from '../types/earnings';

const SEC_HEADERS = {
  'User-Agent': 'SteamPulse research-tool contact@steampulse.io',
  'Accept-Encoding': 'gzip, deflate',
};

// 7-day in-memory cache
const earningsCache = new Map<string, { data: EarningsData; at: number }>();
const EARNINGS_TTL = 7 * 24 * 60 * 60 * 1000;

// 24-hour CIK map cache
let cikMap: Map<string, string> | null = null;
let cikMapFetchedAt = 0;
const CIK_TTL = 24 * 60 * 60 * 1000;

function padCik(cik: string | number): string {
  return String(cik).padStart(10, '0');
}

function isNonUsTicker(ticker: string): boolean {
  return ticker.includes('.');
}

async function fetchCikMap(): Promise<Map<string, string>> {
  if (cikMap && Date.now() - cikMapFetchedAt < CIK_TTL) return cikMap;

  const { data } = await axios.get<Record<string, { cik_str: string; ticker: string }>>(
    'https://www.sec.gov/files/company_tickers.json',
    { headers: SEC_HEADERS, timeout: 12000 },
  );

  const map = new Map<string, string>();
  for (const entry of Object.values(data)) {
    map.set(entry.ticker.toUpperCase(), padCik(entry.cik_str));
  }

  cikMap = map;
  cikMapFetchedAt = Date.now();
  return map;
}

interface XbrlEntry {
  end: string;
  val: number;
  accn: string;
  fy?: number;
  fp?: string;
  form: string;
  filed?: string;
}

function extractQuarterly(
  gaap: Record<string, { units: Record<string, XbrlEntry[]> }>,
  ...fields: string[]
): { end: string; val: number; fp: string; filed: string }[] {
  for (const field of fields) {
    const fieldData = gaap[field];
    if (!fieldData) continue;

    const usd: XbrlEntry[] =
      fieldData.units?.USD ??
      (fieldData.units as Record<string, XbrlEntry[]>)?.['USD/shares'] ??
      [];

    const quarterly = usd.filter(
      e =>
        (e.form === '10-Q' || e.form === '10-K') &&
        e.fp &&
        (e.fp === 'Q1' || e.fp === 'Q2' || e.fp === 'Q3' || e.fp === 'Q4'),
    );

    // Deduplicate by end date, keep most recently filed amendment
    const byEnd = new Map<string, { end: string; val: number; fp: string; filed: string }>();
    for (const e of quarterly) {
      const existing = byEnd.get(e.end);
      if (!existing || (e.filed ?? '') > existing.filed) {
        byEnd.set(e.end, { end: e.end, val: e.val, fp: e.fp!, filed: e.filed ?? '' });
      }
    }

    const sorted = Array.from(byEnd.values()).sort(
      (a, b) => new Date(b.end).getTime() - new Date(a.end).getTime(),
    );

    if (sorted.length > 0) return sorted;
  }
  return [];
}

function formatPeriod(fp: string, end: string): string {
  const date = new Date(end);
  const year = date.getFullYear();
  return `${fp} FY${year}`;
}

function computeVerdict(
  curr: number,
  prior: number | null,
): { verdict: EarningsVerdict; delta: number | null } {
  if (prior === null || prior === 0) return { verdict: 'na', delta: null };
  const delta = Math.round(((curr - prior) / Math.abs(prior)) * 100);
  let verdict: EarningsVerdict = 'in-line';
  if (delta > 2) verdict = 'beat';
  else if (delta < -2) verdict = 'miss';
  return { verdict, delta };
}

export async function getEarnings(ticker: string): Promise<EarningsData> {
  if (isNonUsTicker(ticker)) {
    return { available: false, reason: 'Non-US listing — EDGAR only covers SEC-registered companies' };
  }

  const cached = earningsCache.get(ticker);
  if (cached && Date.now() - cached.at < EARNINGS_TTL) {
    return cached.data;
  }

  try {
    const map = await fetchCikMap();
    const cik = map.get(ticker.toUpperCase());

    if (!cik) {
      return { available: false, reason: 'Ticker not found in SEC EDGAR database' };
    }

    const { data: facts } = await axios.get<{
      entityName: string;
      facts: { 'us-gaap': Record<string, { units: Record<string, XbrlEntry[]> }> };
    }>(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, {
      headers: SEC_HEADERS,
      timeout: 20000,
    });

    const gaap = facts.facts?.['us-gaap'] ?? {};

    const epsValues = extractQuarterly(
      gaap,
      'EarningsPerShareDiluted',
      'EarningsPerShareBasic',
    );

    const revValues = extractQuarterly(
      gaap,
      'RevenueFromContractWithCustomerExcludingAssessedTax',
      'Revenues',
      'SalesRevenueNet',
      'RevenueFromContractWithCustomerIncludingAssessedTax',
    );

    if (epsValues.length === 0) {
      return { available: false, reason: 'No quarterly EPS data found in EDGAR' };
    }

    const recentEps = epsValues.slice(0, 8);
    const revByEnd = new Map(revValues.map(r => [r.end, r.val]));

    const quarters: QuarterData[] = [];
    for (let i = 0; i < Math.min(4, recentEps.length); i++) {
      const curr = recentEps[i];

      // Find same-quarter prior year (within ±45 days of 1 year ago)
      const oneYearAgo = new Date(curr.end);
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      const priorYearEntry = recentEps.find(e => {
        const diff = Math.abs(new Date(e.end).getTime() - oneYearAgo.getTime());
        return diff < 46 * 24 * 60 * 60 * 1000;
      });

      const { verdict, delta } = computeVerdict(curr.val, priorYearEntry?.val ?? null);

      quarters.push({
        period: formatPeriod(curr.fp, curr.end),
        endDate: curr.end,
        revenue: revByEnd.get(curr.end) ?? null,
        eps: curr.val,
        epsDelta: delta,
        verdict,
      });
    }

    // Guidance sentiment: average YoY EPS delta clamped to [-1, 1]
    const deltas = quarters.filter(q => q.epsDelta !== null).map(q => q.epsDelta as number);
    const avgDelta = deltas.length > 0 ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0;
    const guidanceSentiment = Math.round(Math.max(-1, Math.min(1, avgDelta / 50)) * 100) / 100;

    const result: EarningsAvailable = {
      available: true,
      ticker,
      companyName: facts.entityName ?? ticker,
      quarters,
      guidanceSentiment,
      fromCache: false,
    };

    earningsCache.set(ticker, { data: result, at: Date.now() });
    return result;
  } catch (err) {
    console.error('[EDGAR]', (err as Error).message);
    return { available: false, reason: 'EDGAR data temporarily unavailable' };
  }
}
