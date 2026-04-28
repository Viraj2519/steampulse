export interface NlpScore {
  score: number;
  label: 'positive' | 'neutral' | 'negative';
  confidence: number;
}
