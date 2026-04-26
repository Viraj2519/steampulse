import axios from 'axios';
import prisma from '../../../database/client';
import { computeRsi14 } from '../utils/rsiCalculator';
import { DailyPrice, StockData } from '../types/stock';

const AV_BASE = 'https://www.alphavantage.co/query';

interface AvDailyEntry {
  '1. open': string;
  '2. high': string;
  '3. low': string;
  '4. close': string;
  '5. volume': string;
}

interface AvTimeSeriesResponse {
  'Time Series (Daily)'?: Record<string, AvDailyEntry>;
  Note?: string;
  Information?: string;
}

interface AvGlobalQuoteResponse {
  'Global Quote'?: {
    '05. price': string;
    '09. change': string;
    '10. change percent': string;
    '06. volume': string;
  };
  Note?: string;
  Information?: string;
}

function isRateLimited(body: { Note?: string; Information?: string }): boolean {
  return !!(body.Note?.includes('API rate limit') || body.Information?.includes('rate limit') || body.Information?.includes('25 requests per day'));
}

function deltaPct(prices: DailyPrice[], days: number): number | null {
  if (prices.length < days + 1) return null;
  const recent = prices[prices.length - 1].close;
  const prior = prices[prices.length - 1 - days].close;
  if (prior === 0) return null;
  return Math.round(((recent - prior) / prior) * 10000) / 100;
}

async function fetchFromAlphaVantage(ticker: string): Promise<StockData> {
  const key = process.env.ALPHA_VANTAGE_KEY!;

  const [tsRes, quoteRes] = await Promise.all([
    axios.get<AvTimeSeriesResponse>(AV_BASE, {
      params: { function: 'TIME_SERIES_DAILY', symbol: ticker, outputsize: 'compact', apikey: key },
      timeout: 10_000,
    }),
    axios.get<AvGlobalQuoteResponse>(AV_BASE, {
      params: { function: 'GLOBAL_QUOTE', symbol: ticker, apikey: key },
      timeout: 10_000,
    }),
  ]);

  if (isRateLimited(tsRes.data)) {
    throw Object.assign(new Error('Alpha Vantage rate limit reached'), { code: 'AV_RATE_LIMIT' });
  }

  const timeSeries = tsRes.data['Time Series (Daily)'];
  if (!timeSeries) {
    throw new Error(`No time series data for ticker ${ticker}`);
  }

  const prices: DailyPrice[] = Object.entries(timeSeries)
    .map(([date, entry]) => ({
      date,
      open: parseFloat(entry['1. open']),
      close: parseFloat(entry['4. close']),
      volume: parseInt(entry['5. volume'], 10),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const closes = prices.map(p => p.close);
  const rsi14 = computeRsi14(closes);

  // Upsert in batches of 50
  const BATCH = 50;
  for (let i = 0; i < prices.length; i += BATCH) {
    const batch = prices.slice(i, i + BATCH);
    await prisma.$transaction(
      batch.map(p =>
        prisma.stockPrice.upsert({
          where: { ticker_date: { ticker, date: new Date(p.date) } },
          create: { ticker, date: new Date(p.date), open: p.open, close: p.close, volume: BigInt(p.volume), rsi14 },
          update: { open: p.open, close: p.close, volume: BigInt(p.volume), rsi14 },
        })
      )
    );
  }

  const gq = quoteRes.data['Global Quote'];
  const price = gq ? parseFloat(gq['05. price']) : prices[prices.length - 1]?.close ?? 0;
  const change = gq ? parseFloat(gq['09. change']) : 0;
  const changePercent = gq ? parseFloat(gq['10. change percent'].replace('%', '')) : 0;
  const volume = gq ? parseInt(gq['06. volume'], 10) : 0;

  return {
    ticker,
    price,
    change,
    changePercent,
    volume,
    delta7d: deltaPct(prices, 7),
    delta30d: deltaPct(prices, 30),
    rsi14,
    prices,
    fromCache: false,
  };
}

export async function getStockData(ticker: string): Promise<StockData> {
  // Check cache: any row for this ticker created today
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let cached: { open: number; close: number; volume: bigint; rsi14: number | null; date: Date }[] = [];
  try {
    cached = await prisma.stockPrice.findMany({
      where: { ticker, createdAt: { gte: today } },
      orderBy: { date: 'asc' },
      select: { date: true, open: true, close: true, volume: true, rsi14: true },
    });
  } finally {
    // connection returned to pool
  }

  if (cached.length > 0) {
    const prices: DailyPrice[] = cached.map(r => ({
      date: r.date.toISOString().split('T')[0],
      open: r.open,
      close: r.close,
      volume: Number(r.volume),
    }));
    const last = prices[prices.length - 1];
    return {
      ticker,
      price: last.close,
      change: 0,
      changePercent: 0,
      volume: last.volume,
      delta7d: deltaPct(prices, 7),
      delta30d: deltaPct(prices, 30),
      rsi14: cached[cached.length - 1].rsi14,
      prices,
      fromCache: true,
    };
  }

  return fetchFromAlphaVantage(ticker);
}
