export interface StockPrice {
  date: string;
  open: number;
  close: number;
  volume: number;
}

export interface StockData {
  ticker: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  delta7d: number | null;
  delta30d: number | null;
  rsi14: number | null;
  prices: StockPrice[];
  fromCache: boolean;
}

export interface StockPrivate {
  isPrivate: true;
}

export type StockResponse = StockData | StockPrivate;

export function isPrivateStock(r: StockResponse): r is StockPrivate {
  return (r as StockPrivate).isPrivate === true;
}

export type RangeKey = '30D' | '90D' | '1Y';
