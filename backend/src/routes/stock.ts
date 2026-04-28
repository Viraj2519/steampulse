import { Router, Request, Response, NextFunction } from 'express';
import { getStockData } from '../services/stockService';
import { recordSignal } from '../services/signalService';
import prisma from '../../../database/client';

export const stockRouter = Router();

// GET /api/stock/:ticker
stockRouter.get('/:ticker', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ticker } = req.params;

    if (!ticker || ticker.trim() === '') {
      res.status(400).json({ error: 'Ticker is required' });
      return;
    }

    if (ticker.toUpperCase() === 'PRIVATE') {
      res.json({ isPrivate: true });
      return;
    }

    const data = await getStockData(ticker.toUpperCase());

    // Record RSI signal (fire-and-forget, non-blocking)
    if (data.rsi14 != null) {
      (async () => {
        try {
          const pub = await prisma.publisher.findFirst({
            where: { ticker: ticker.toUpperCase() },
            select: { id: true },
          });
          if (pub) await recordSignal(pub.id, 'rsi', data.rsi14!, { ticker: ticker.toUpperCase() });
        } catch {}
      })();
    }

    res.json(data);
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === 'AV_RATE_LIMIT') {
      res.status(429).json({ error: 'Stock data rate limit reached. Try again tomorrow.' });
      return;
    }
    next(err);
  }
});
