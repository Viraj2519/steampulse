import axios from 'axios';
import { NlpScore } from '../types/nlp';
import { scoreText, scoreLabel } from '../utils/sentimentScorer';

const NLP_URL = process.env.NLP_SERVICE_URL ?? 'http://localhost:5001';

function keywordFallback(texts: string[]): NlpScore[] {
  return texts.map(text => {
    const score = scoreText(text);
    return { score, label: scoreLabel(score), confidence: Math.abs(score) };
  });
}

export async function scoreTexts(
  texts: string[],
  context: 'financial' | 'social',
): Promise<NlpScore[]> {
  if (texts.length === 0) return [];
  try {
    const { data } = await axios.post(
      `${NLP_URL}/nlp/score`,
      { texts, context },
      { timeout: 15000 },
    );
    return data.scores as NlpScore[];
  } catch {
    return keywordFallback(texts);
  }
}
