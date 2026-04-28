import Groq from 'groq-sdk';
import { AnalysisReport, AnalyzeRequest, HealthGrade } from '../types/analysis';

const VALID_GRADES: HealthGrade[] = ['Strong', 'Stable', 'Weakening', 'Distressed'];
const FORBIDDEN_FIELDS = ['stock_signal', 'anomalies', 'directional_probability'];

function validate(obj: Record<string, unknown>): AnalysisReport {
  for (const field of FORBIDDEN_FIELDS) {
    if (field in obj) throw new Error(`Response contains forbidden field: ${field}`);
  }

  const required: (keyof AnalysisReport)[] = [
    'health_grade', 'health_reasoning', 'game_portfolio_summary',
    'sentiment_narrative', 'earnings_context', 'active_leaks_summary',
    'risk_factors', 'watch_points', 'last_updated',
  ];
  for (const key of required) {
    if (!(key in obj)) throw new Error(`Response missing field: ${key}`);
  }

  if (!VALID_GRADES.includes(obj.health_grade as HealthGrade)) {
    throw new Error(`Invalid health_grade: ${obj.health_grade}`);
  }
  if (!Array.isArray(obj.risk_factors) || obj.risk_factors.length !== 3) {
    throw new Error('risk_factors must be an array of exactly 3 strings');
  }
  if (!Array.isArray(obj.watch_points) || obj.watch_points.length < 2) {
    throw new Error('watch_points must have at least 2 items');
  }

  return obj as unknown as AnalysisReport;
}

function buildPrompt(req: AnalyzeRequest): string {
  return `You are a publisher health analyst for a gaming industry research tool.

Analyse the following data and return a JSON health report. Return JSON ONLY — no markdown, no backticks, no explanation outside the JSON object.

INPUT DATA:
- Game: ${req.gameName}
- Publisher: ${req.publisher}
- Stock ticker: ${req.ticker ?? 'Private (not publicly traded)'}
- Review score: ${req.reviewScore}%
- Total reviews: ${req.reviewCount.toLocaleString()}
- Patches in last 30 days: ${req.patchCount30d}
- 30-day player count delta: ${req.playerDelta30d !== null ? `${req.playerDelta30d}%` : 'unavailable'}
- 30-day stock price delta: ${req.stockDelta30d !== null ? `${req.stockDelta30d}%` : 'N/A (private or unavailable)'}
- RSI-14: ${req.rsi !== null ? req.rsi : 'N/A'}
- News sentiment avg: ${req.newsSentimentAvg !== null ? req.newsSentimentAvg.toFixed(2) : 'not yet available'} (scale: -1 very negative to +1 very positive)
- Earnings beat/miss (most recent quarter): ${req.earningsBeatMiss ?? 'not available'}
- Earnings guidance sentiment: ${req.guidanceSentiment !== null ? req.guidanceSentiment.toFixed(2) : 'not available'} (scale: -1 deteriorating to +1 improving)
- Active leaks: ${req.activeLeaks.length === 0 ? 'none' : req.activeLeaks.map(l => `[${l.sourceTier.toUpperCase()} ${Math.round(l.confidence * 100)}%] ${l.summary}`).join('; ')}

REQUIRED OUTPUT (valid JSON, nothing else):
{
  "health_grade": "Strong" | "Stable" | "Weakening" | "Distressed",
  "health_reasoning": "2-3 sentences explaining the grade",
  "game_portfolio_summary": "which games are healthy vs declining. Max 3 sentences.",
  "sentiment_narrative": "plain English read of community sentiment. Max 3 sentences.",
  "earnings_context": "how financials fit the trajectory. Max 2 sentences.",
  "active_leaks_summary": ${req.activeLeaks.length === 0 ? 'null' : '"brief 1-sentence synthesis of active leaks"'},
  "risk_factors": ["string", "string", "string"],
  "watch_points": ["string", "string"],
  "last_updated": "${new Date().toISOString()}"
}

RULES:
- health_grade must be exactly one of: Strong, Stable, Weakening, Distressed
- risk_factors must be exactly 3 strings
- watch_points must be 2-3 strings
- active_leaks_summary must be ${req.activeLeaks.length === 0 ? 'null (no leaks)' : 'a string (leaks present above)'}
- NEVER include: stock_signal, confidence as a stock score, anomalies, directional_probability
- Base all language on the observable data above, not predictions`;
}

export async function runAnalysis(req: AnalyzeRequest): Promise<AnalysisReport> {
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

  const completion = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: buildPrompt(req) }],
    response_format: { type: 'json_object' },
    temperature: 0.3,
  });

  const text = completion.choices[0]?.message?.content ?? '';

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('AI returned non-JSON response');
  }

  return validate(parsed);
}
