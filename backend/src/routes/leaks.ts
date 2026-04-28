import { Router, Request, Response, NextFunction } from 'express';
import { getActiveLeaks, ingestLeak, scrapeRSSLeaks, updateLeakStatus } from '../services/leakService';
import { IngestLeakPayload, LeakStatus, SourceTier } from '../types/leak';

export const leaksRouter = Router();

const VALID_TIERS: SourceTier[] = ['esrb', 'uspto', 'court', 'dev', 'journalist', 'forum', 'chan'];
const VALID_STATUSES: LeakStatus[] = ['active', 'confirmed', 'denied', 'expired'];

// In-memory per-publisher scan state (lost on restart — intentional, avoids DB churn)
const scrapingPublishers = new Set<string>();
const lastScrapeAttempt = new Map<string, number>();
const SCRAPE_COOLDOWN_MS = 30 * 60 * 1000; // 30 min between auto-scans

// GET /api/leaks/:publisher — active leaks; auto-triggers LLM scan when no leaks are stored
leaksRouter.get('/:publisher', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const publisher = decodeURIComponent(req.params.publisher);
    if (!publisher) { res.status(400).json({ error: 'publisher is required' }); return; }

    const leaks = await getActiveLeaks(publisher);
    const key = publisher.toLowerCase();
    const scanning = scrapingPublishers.has(key);
    const lastAttempt = lastScrapeAttempt.get(key) ?? 0;
    const cooldownExpired = Date.now() - lastAttempt > SCRAPE_COOLDOWN_MS;

    // Auto-scan: no stored leaks, not already scanning, and cooldown elapsed
    if (leaks.length === 0 && !scanning && cooldownExpired) {
      scrapingPublishers.add(key);
      lastScrapeAttempt.set(key, Date.now());
      scrapeRSSLeaks(publisher)
        .catch(() => null)
        .finally(() => scrapingPublishers.delete(key));
      res.json({ leaks: [], scanning: true });
      return;
    }

    res.json({ leaks, scanning });
  } catch (err) {
    next(err);
  }
});

// POST /api/leaks/ingest — ingest a single raw leak
leaksRouter.post('/ingest', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Partial<IngestLeakPayload>;
    if (!body.publisher || !body.externalId || !body.rawText || !body.sourceId || !body.sourceTier || !body.publishedAt) {
      res.status(400).json({ error: 'publisher, externalId, rawText, sourceId, sourceTier, publishedAt required' });
      return;
    }
    if (!VALID_TIERS.includes(body.sourceTier as SourceTier)) {
      res.status(400).json({ error: `sourceTier must be one of: ${VALID_TIERS.join(', ')}` });
      return;
    }
    const leak = await ingestLeak(body as IngestLeakPayload);
    res.json(leak);
  } catch (err) {
    next(err);
  }
});

// POST /api/leaks/scrape/:publisher — manual re-scan (resets cooldown)
leaksRouter.post('/scrape/:publisher', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const publisher = decodeURIComponent(req.params.publisher);
    const key = publisher.toLowerCase();

    // If already scanning, just report it
    if (scrapingPublishers.has(key)) {
      res.json({ ingested: 0, scanning: true });
      return;
    }

    scrapingPublishers.add(key);
    lastScrapeAttempt.set(key, Date.now());
    const count = await scrapeRSSLeaks(publisher).finally(() => scrapingPublishers.delete(key));
    res.json({ ingested: count, scanning: false });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/leaks/:id/status — update a leak's status
leaksRouter.patch('/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body as { status?: LeakStatus };
    if (isNaN(id)) { res.status(400).json({ error: 'invalid id' }); return; }
    if (!status || !VALID_STATUSES.includes(status)) {
      res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
      return;
    }
    const leak = await updateLeakStatus(id, status);
    if (!leak) { res.status(404).json({ error: 'Leak not found' }); return; }
    res.json(leak);
  } catch (err) {
    next(err);
  }
});
