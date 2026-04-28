export type EarningsVerdict = 'beat' | 'miss' | 'in-line' | 'na';

export interface QuarterData {
  period: string;
  endDate: string;
  revenue: number | null;
  eps: number | null;
  epsDelta: number | null;
  verdict: EarningsVerdict;
}

export interface EarningsAvailable {
  available: true;
  ticker: string;
  companyName: string;
  quarters: QuarterData[];
  guidanceSentiment: number;
  fromCache: boolean;
}

export interface EarningsUnavailable {
  available: false;
  reason: string;
}

export type EarningsData = EarningsAvailable | EarningsUnavailable;
