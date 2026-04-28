import Groq from 'groq-sdk';
import { ClaimType, SourceTier } from '../types/leak';

const SOURCE_BASE_CONFIDENCE: Record<SourceTier, number> = {
  esrb:       0.95,
  uspto:      0.85,
  court:      0.80,
  dev:        0.70,
  journalist: 0.65,
  forum:      0.40,
  chan:        0.15,
};

interface ClassifierResult {
  claimType: ClaimType;
  claimSpecificity: number;
  summary: string;
}

interface ClassifiedLeak extends ClassifierResult {
  confidence: number;
}

export async function classifyLeak(
  rawText: string,
  sourceTier: SourceTier,
  publishedAt: string,
  corrobCount: number,
): Promise<ClassifiedLeak> {
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

  const prompt = `You are a gaming industry leak analyst. Classify the following leak post and return JSON only.

POST TEXT:
${rawText.slice(0, 1500)}

REQUIRED OUTPUT (valid JSON, nothing else):
{
  "claimType": "sequel" | "dlc" | "port" | "acquisition" | "cancellation" | "other",
  "claimSpecificity": <integer 1-5 where 1=vague, 5=exact title+date named>,
  "summary": "<one sentence, max 120 chars, factual, no speculation>"
}

RULES:
- claimType must be exactly one of the listed values
- claimSpecificity must be an integer 1-5
- summary must be a single sentence under 120 characters`;

  const completion = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    temperature: 0.1,
  });

  const text = completion.choices[0]?.message?.content ?? '';
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Classifier returned non-JSON response');
  }

  const claimType = parsed.claimType as ClaimType;
  const claimSpecificity = Number(parsed.claimSpecificity);
  const summary = String(parsed.summary ?? '').slice(0, 120);

  const validTypes: ClaimType[] = ['sequel', 'dlc', 'port', 'acquisition', 'cancellation', 'other'];
  if (!validTypes.includes(claimType)) throw new Error(`Invalid claimType: ${claimType}`);
  if (isNaN(claimSpecificity) || claimSpecificity < 1 || claimSpecificity > 5) {
    throw new Error(`Invalid claimSpecificity: ${claimSpecificity}`);
  }

  const confidence = computeConfidence(sourceTier, publishedAt, claimSpecificity, corrobCount);

  return { claimType, claimSpecificity, summary, confidence };
}

function computeConfidence(
  sourceTier: SourceTier,
  publishedAt: string,
  specificity: number,
  corrobCount: number,
): number {
  let score = SOURCE_BASE_CONFIDENCE[sourceTier] ?? 0.3;

  // Time decay: lose 1% per week over 12 weeks
  const ageWeeks = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60 * 24 * 7);
  const decay = Math.min(0.12, ageWeeks * 0.01);
  score -= decay;

  // Specificity boost: +2% per point above 1
  score += (specificity - 1) * 0.02;

  // Corroboration boost
  if (corrobCount === 2) score += 0.15;
  else if (corrobCount >= 3) score += 0.25;

  return Math.max(0.05, Math.min(0.99, parseFloat(score.toFixed(3))));
}
