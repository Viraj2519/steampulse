export interface DailyPrice {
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
  prices: DailyPrice[];
  fromCache: boolean;
}

export interface StockPrivate {
  isPrivate: true;
}

export type StockResponse = StockData | StockPrivate;
