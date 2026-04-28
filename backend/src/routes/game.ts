import { Router, Request, Response, NextFunction } from 'express';
import * as steamService from '../services/steamService';
import * as cacheService from '../services/cacheService';
import * as signalService from '../services/signalService';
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

    // Resolve DB publisher id — upsert so publisher row always exists after first game visit
    let publisherId: number | null = null;
    if (entry) {
      try {
        const pub = await prisma.publisher.upsert({
          where: { name: entry.name },
          update: {},
          create: {
            name: entry.name,
            steamName: entry.steamName,
            ticker: entry.ticker ?? null,
            exchange: entry.exchange ?? null,
            isPrivate: entry.isPrivate,
          },
        });
        publisherId = pub.id;
      } catch {
        // non-fatal: leaderboard will show 0 for this publisher until retry
      }
    }

    // Resolve DLC publisher infos for any DLC whose publisher differs from the base game
    details.dlc = details.dlc.map(d => {
      if (!d.publisher || d.publisher === details.publisher) return { ...d, publisherInfo: null };
      const dlcEntry = resolvePublisher(d.publisher);
      return {
        ...d,
        publisherInfo: dlcEntry
          ? { publisher: dlcEntry.name, ticker: dlcEntry.ticker, exchange: dlcEntry.exchange, isPrivate: dlcEntry.isPrivate }
          : null,
      };
    });

    // Persist game in DB (non-blocking on failure)
    cacheService.upsertGame(appId, details.name, publisherId, details.currentPlayers).catch(() => null);

    // Record player count signal for trend charts (fire-and-forget)
    if (publisherId !== null) {
      signalService
        .recordSignal(publisherId, 'player_count', details.currentPlayers, { appId, name: details.name })
        .catch(() => null);
    }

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

// GET /api/watchlist/summaries?appIds=1,2,3
gameRouter.get('/watchlist/summaries', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const raw = (req.query.appIds as string | undefined)?.trim();
    if (!raw) { res.json([]); return; }
    const appIds = raw.split(',').map(Number).filter(n => !isNaN(n) && n > 0);
    if (appIds.length === 0) { res.json([]); return; }

    const games = await prisma.game.findMany({
      where: { appId: { in: appIds } },
      include: {
        publisher: {
          include: {
            reports: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { healthGrade: true },
            },
          },
        },
      },
    });

    const result = games.map(g => ({
      appId: g.appId,
      name: g.name,
      currentPlayers: g.currentPlayers,
      healthGrade: g.publisher?.reports[0]?.healthGrade ?? null,
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/publisher/:name/portfolio
gameRouter.get('/publisher/:name/portfolio', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const name = decodeURIComponent(req.params.name).trim();
    const entry = resolvePublisher(name);
    if (!entry) {
      res.status(404).json({ error: 'Publisher not found' });
      return;
    }

    const games = await prisma.game.findMany({
      where: {
        publisher: {
          OR: [
            { steamName: entry.steamName },
            { name: entry.name },
          ],
        },
      },
      orderBy: { currentPlayers: 'desc' },
      take: 24,
    });

    const result = games.map(g => ({
      appId: g.appId,
      name: g.name,
      currentPlayers: g.currentPlayers ?? 0,
      reviewScore: 0,
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});
