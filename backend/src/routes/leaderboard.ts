import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../../../database/client';
import rawTickerMap from '../utils/tickerMap.json';
import { llmSeedAllPublishers, isSeedRunning } from '../services/llmSyncService';

export const leaderboardRouter = Router();

interface TickerEntry {
  steamName: string;
  name: string;
  ticker: string | null;
  exchange: string | null;
  isPrivate: boolean;
}

function stableId(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return (h % 900000) + 100000;
}

const CANONICAL_PUBLISHERS: TickerEntry[] = (() => {
  const seen = new Set<string>();
  const out: TickerEntry[] = [];
  for (const e of rawTickerMap as TickerEntry[]) {
    if (!seen.has(e.name)) {
      seen.add(e.name);
      out.push(e);
    }
  }
  return out;
})();

// GET /api/publishers/leaderboard
leaderboardRouter.get('/leaderboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    // Startup seed ensures all publisher rows exist; FK join finds their linked games.
    const dbRows = await prisma.publisher.findMany({
      include: {
        games: { select: { currentPlayers: true } },
        reports: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { healthGrade: true },
        },
        signalHistory: {
          where: { signalType: 'rsi' },
          orderBy: { timestamp: 'desc' },
          take: 1,
          select: { value: true },
        },
      },
    });

    const dbByName = new Map(dbRows.map(p => [p.name.toLowerCase(), p]));

    const result = CANONICAL_PUBLISHERS.map(entry => {
      const db = dbByName.get(entry.name.toLowerCase()) ?? null;
      return {
        id:           db?.id ?? stableId(entry.name),
        name:         entry.name,
        ticker:       entry.ticker,
        isPrivate:    entry.isPrivate,
        healthGrade:  db?.reports[0]?.healthGrade ?? null,
        latestRsi:    db?.signalHistory[0]?.value ?? null,
        totalPlayers: db?.games.reduce((s, g) => s + (g.currentPlayers ?? 0), 0) ?? 0,
        gameCount:    db?.games.length ?? 0,
      };
    });

    result.sort((a, b) => b.totalPlayers - a.totalPlayers || a.name.localeCompare(b.name));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/publishers/seed — triggers LLM-driven game seed in background
leaderboardRouter.post('/seed', (_req: Request, res: Response) => {
  if (isSeedRunning()) {
    res.status(202).json({ status: 'already_running', message: 'Seed already in progress — check server logs.' });
    return;
  }
  llmSeedAllPublishers().catch(err => console.error('[llm-seed] unhandled error:', err));
  res.status(202).json({ status: 'started', message: 'LLM game seed started in background. Leaderboard data will populate over the next few minutes.' });
});
