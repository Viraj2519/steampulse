import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../../../database/client';
import { getSignalHistory, SignalType } from '../services/signalService';

export const signalsRouter = Router();

const VALID_TYPES: SignalType[] = ['player_count', 'rsi', 'sentiment_score'];

// GET /api/signals/:publisher/history?type=player_count&days=30
signalsRouter.get('/:publisher/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const name = decodeURIComponent(req.params.publisher);
    const signalType = (req.query.type as string) ?? 'player_count';
    const days = Math.min(Math.max(parseInt((req.query.days as string) ?? '30', 10), 1), 90);

    if (!VALID_TYPES.includes(signalType as SignalType)) {
      res.status(400).json({ error: 'Invalid signal type' });
      return;
    }

    let pub: { id: number } | null = null;
    try {
      pub = await prisma.publisher.findFirst({
        where: { OR: [{ name }, { steamName: name }] },
        select: { id: true },
      });
    } finally {}

    if (!pub) {
      res.json([]);
      return;
    }

    const history = await getSignalHistory(pub.id, signalType as SignalType, days);
    res.json(history);
  } catch (err) {
    next(err);
  }
});
