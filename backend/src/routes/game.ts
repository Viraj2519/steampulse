import { Router, Request, Response, NextFunction } from 'express';
import * as steamService from '../services/steamService';
import * as cacheService from '../services/cacheService';
import prisma from '../../../database/client';
import tickerMap from '../utils/tickerMap.json';

export const gameRouter = Router();

interface TickerEntry {
  steamName: string;
  name: string;
  ticker: string | null;
  exchange: string | null;
  isPrivate: boolean;
}

function resolvePublisher(publisherName: string): TickerEntry | null {
  const normalized = publisherName.toLowerCase().trim();
  return (tickerMap as TickerEntry[]).find(
    entry =>
      entry.steamName.toLowerCase() === normalized ||
      entry.name.toLowerCase() === normalized ||
      normalized.includes(entry.steamName.toLowerCase()) ||
      entry.steamName.toLowerCase().includes(normalized)
  ) ?? null;
}

// GET /api/search?q=
gameRouter.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = (req.query.q as string | undefined)?.trim();
    if (!q) {
      res.status(400).json({ error: 'Query parameter q is required' });
      return;
    }
    const results = await steamService.searchGames(q);
    res.json(results);
  } catch (err) {
    next(err);
  }
});

// GET /api/game/:appId
gameRouter.get('/game/:appId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appId = parseInt(req.params.appId, 10);
    if (isNaN(appId) || appId <= 0) {
      res.status(400).json({ error: 'Invalid appId' });
      return;
    }

    const details = await steamService.getGameDetails(appId);

    // Compute 30-day player delta from stored count.
    // First visit: stored is null — treat as 0% (baseline just established).
    const stored = await cacheService.getStoredPlayerCount(appId);
    details.playerCountDelta =
      stored !== null && stored > 0
        ? Math.round(((details.currentPlayers - stored) / stored) * 100)
        : 0;

    // Resolve publisher to ticker entry
    const entry = resolvePublisher(details.publisher);
    details.publisherInfo = entry
      ? { publisher: entry.name, ticker: entry.ticker, exchange: entry.exchange, isPrivate: entry.isPrivate }
      : null;

    // Resolve DB publisher id
    let publisherId: number | null = null;
    if (entry) {
      try {
        const pub = await prisma.publisher.findFirst({ where: { steamName: entry.steamName } });
        publisherId = pub?.id ?? null;
      } finally {
        // connection returned to pool
      }
    }

    // Persist game in DB (non-blocking on failure)
    cacheService.upsertGame(appId, details.name, publisherId, details.currentPlayers).catch(() => null);

    res.json(details);
  } catch (err) {
    next(err);
  }
});

// GET /api/publisher/:name
gameRouter.get('/publisher/:name', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const name = decodeURIComponent(req.params.name).trim();
    const entry = resolvePublisher(name);
    if (!entry) {
      res.status(404).json({ error: 'Publisher not found' });
      return;
    }
    res.json({
      publisher: entry.name,
      ticker: entry.ticker,
      exchange: entry.exchange,
      isPrivate: entry.isPrivate,
    });
  } catch (err) {
    next(err);
  }
});
