export function computeRsi14(closes: number[]): number | null {
  if (closes.length < 15) return null;

  // Use the most recent 15 closes (14 changes)
  const slice = closes.slice(-15);
  let gains = 0;
  let losses = 0;

  for (let i = 1; i < slice.length; i++) {
    const delta = slice[i] - slice[i - 1];
    if (delta > 0) gains += delta;
    else losses += Math.abs(delta);
  }

  const avgGain = gains / 14;
  const avgLoss = losses / 14;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Math.round((100 - 100 / (1 + rs)) * 100) / 100;
}
