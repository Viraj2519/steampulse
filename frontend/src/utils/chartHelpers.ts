import { StockPrice, RangeKey } from '../types/stock';

const RANGE_DAYS: Record<RangeKey, number> = {
  '30D': 30,
  '90D': 90,
  '1Y': 365,
};

export function filterByRange(prices: StockPrice[], range: RangeKey): StockPrice[] {
  const days = RANGE_DAYS[range];
  return prices.slice(-days);
}

export function rsiLabel(rsi: number): string {
  if (rsi >= 70) return 'Overbought';
  if (rsi <= 30) return 'Oversold';
  return 'Neutral';
}

export function rsiClass(rsi: number): 'overbought' | 'oversold' | 'neutral' {
  if (rsi >= 70) return 'overbought';
  if (rsi <= 30) return 'oversold';
  return 'neutral';
}

export function formatVolume(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
  return String(v);
}

export function deltaClass(v: number | null): 'positive' | 'negative' | 'neutral' {
  if (v === null) return 'neutral';
  if (v > 0) return 'positive';
  if (v < 0) return 'negative';
  return 'neutral';
}
