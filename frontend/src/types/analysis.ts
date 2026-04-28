import { ActiveLeakSummary } from './leak';

export type HealthGrade = 'Strong' | 'Stable' | 'Weakening' | 'Distressed';

export interface AnalysisReport {
  health_grade: HealthGrade;
  health_reasoning: string;
  game_portfolio_summary: string;
  sentiment_narrative: string;
  earnings_context: string;
  active_leaks_summary: string | null;
  risk_factors: [string, string, string];
  watch_points: string[];
  last_updated: string;
}

export interface AnalyzePayload {
  appId: number;
  gameName: string;
  publisher: string;
  ticker: string | null;
  reviewScore: number;
  reviewCount: number;
  patchCount30d: number;
  playerDelta30d: number | null;
  stockDelta30d: number | null;
  rsi: number | null;
  newsSentimentAvg: number | null;
  earningsBeatMiss: 'beat' | 'miss' | 'in-line' | null;
  guidanceSentiment: number | null;
  activeLeaks: ActiveLeakSummary[];
}
