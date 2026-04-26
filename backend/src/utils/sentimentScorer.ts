const POSITIVE = new Set([
  'beat', 'beats', 'exceeded', 'exceeds', 'launch', 'launches', 'launched', 'release',
  'growth', 'grow', 'growing', 'success', 'successful', 'profit', 'profitable', 'hit',
  'milestone', 'surge', 'surges', 'gain', 'gains', 'acquire', 'acquisition', 'expand',
  'expansion', 'record', 'strong', 'strength', 'increase', 'increased', 'rises', 'rose',
  'award', 'awards', 'praised', 'best', 'popular', 'excellent', 'impressive', 'amazing',
  'breakthrough', 'innovative', 'partnership', 'invest', 'invests', 'invested',
  'upgrade', 'optimized', 'improved', 'improvement', 'celebrated', 'wins', 'won',
]);

const NEGATIVE = new Set([
  'miss', 'misses', 'missed', 'decline', 'declines', 'declined', 'layoff', 'layoffs',
  'lawsuit', 'controversy', 'delay', 'delays', 'delayed', 'cancel', 'cancelled', 'cancels',
  'loss', 'losses', 'drop', 'drops', 'dropped', 'fail', 'fails', 'failed', 'cut', 'cuts',
  'fired', 'fire', 'closure', 'closed', 'shutdown', 'shutting', 'bankruptcy', 'bankrupt',
  'decrease', 'decreases', 'fell', 'fall', 'falls', 'poor', 'worst', 'disappointing',
  'disappoints', 'disappointed', 'concern', 'concerns', 'risk', 'risks', 'problem',
  'problems', 'issues', 'complaint', 'complaints', 'refund', 'crunch', 'toxic', 'abuse',
  'investigation', 'investigate', 'sued', 'suing', 'debt', 'controversy', 'criticized',
  'criticism', 'backlash', 'outrage', 'broken', 'unplayable', 'disaster', 'terrible',
]);

export function scoreText(text: string): number {
  const words = text.toLowerCase().split(/\W+/).filter(Boolean);
  let pos = 0;
  let neg = 0;
  for (const w of words) {
    if (POSITIVE.has(w)) pos++;
    if (NEGATIVE.has(w)) neg++;
  }
  const total = pos + neg;
  if (total === 0) return 0;
  return Math.max(-1, Math.min(1, (pos - neg) / total));
}

export function scoreLabel(score: number): 'positive' | 'neutral' | 'negative' {
  if (score > 0.1) return 'positive';
  if (score < -0.1) return 'negative';
  return 'neutral';
}
