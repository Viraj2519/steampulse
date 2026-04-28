import { Router, Request, Response, NextFunction } from 'express';
import { runAnalysis } from '../services/aiService';
import { AnalyzeRequest } from '../types/analysis';
import prisma from '../../../database/client';

export const analyzeRouter = Router();

// POST /api/analyze
analyzeRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Partial<AnalyzeRequest>;

    if (!body.gameName || !body.publisher) {
      res.status(400).json({ error: 'gameName and publisher are required' });
      return;
    }

    const analyzeReq: AnalyzeRequest = {
      appId: body.appId ?? 0,
      gameName: body.gameName,
      publisher: body.publisher,
      ticker: body.ticker ?? null,
      reviewScore: body.reviewScore ?? 0,
      reviewCount: body.reviewCount ?? 0,
      patchCount30d: body.patchCount30d ?? 0,
      playerDelta30d: body.playerDelta30d ?? null,
      stockDelta30d: body.stockDelta30d ?? null,
      rsi: body.rsi ?? null,
      newsSentimentAvg: body.newsSentimentAvg ?? null,
      earningsBeatMiss: body.earningsBeatMiss ?? null,
      guidanceSentiment: body.guidanceSentiment ?? null,
      activeLeaks: body.activeLeaks ?? [],
    };

    const report = await runAnalysis(analyzeReq);

    // Persist report — keep last 5 per publisher
    try {
      const pub = await prisma.publisher.findFirst({ where: { name: body.publisher } });
      await prisma.publisherReport.create({
        data: {
          publisherId: pub?.id ?? null,
          gameName: body.gameName,
          healthGrade: report.health_grade,
          reportJson: report as object,
        },
      });
      if (pub) {
        const old = await prisma.publisherReport.findMany({
          where: { publisherId: pub.id },
          orderBy: { createdAt: 'desc' },
          skip: 5,
          select: { id: true },
        });
        if (old.length > 0) {
          await prisma.publisherReport.deleteMany({ where: { id: { in: old.map(r => r.id) } } });
        }
      }
    } catch {
      // Non-fatal — report still returned to client
    }

    res.json(report);
  } catch (err) {
    const e = err as Error & { code?: string; status?: number };

    // Log the real error so it's visible in the backend terminal
    console.error('[AI error]', e.message);

    const msg = e.message ?? '';

    if (msg.includes('401') || msg.includes('invalid_api_key') || msg.includes('No API key')) {
      res.status(401).json({ error: 'Groq API key invalid or missing. Check GROQ_API_KEY in backend/.env.' });
      return;
    }
    if (msg.includes('429') || msg.includes('rate_limit') || msg.includes('rate limit') || e.status === 429) {
      res.status(429).json({ error: 'Groq rate limit reached. Free tier: 14,400 req/day, 30 req/min. Try again shortly.' });
      return;
    }
    if (
      msg.includes('forbidden field') ||
      msg.includes('missing field') ||
      msg.includes('Invalid health_grade') ||
      msg.includes('risk_factors') ||
      msg.includes('watch_points') ||
      msg.includes('non-JSON')
    ) {
      res.status(500).json({ error: `Invalid AI response: ${msg}` });
      return;
    }
    next(err);
  }
});
