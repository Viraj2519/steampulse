import Groq from 'groq-sdk';
import prisma from '../../../database/client';
import { classifyLeak } from './leakClassifier';
import { IngestLeakPayload, LeakRecord, LeakStatus, SourceTier } from '../types/leak';
import { RSS_FEEDS } from '../utils/rssFeedList';
import Parser from 'rss-parser';

interface CandidateArticle {
  title: string;
  snippet: string;
  source: string;
  link: string;
  pubDate: Date;
}

// Use Groq/Llama to decide which RSS articles are genuine leaks for the publisher.
// Returns indices of the candidate array that the LLM identified as leaks.
async function identifyLeaksWithLLM(
  publisher: string,
  candidates: CandidateArticle[],
): Promise<number[]> {
  if (candidates.length === 0) return [];

  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

  const articleList = candidates
    .map((c, i) => `${i + 1}. [${c.source}] ${c.title}`)
    .join('\n');

  const prompt = `You are a gaming industry intelligence analyst specialising in leaks and rumours.

Publisher: "${publisher}"

Review these ${candidates.length} recent gaming news headlines. Identify which ones report a genuine game leak, unconfirmed rumour, unannounced product, or significant unrevealed industry information specifically about "${publisher}" or their games.

HEADLINES:
${articleList}

RETURN JSON ONLY — no markdown, no text outside the JSON:
{
  "leak_indices": [<1-based integers of leak headlines>]
}

INCLUDE: unannounced sequels, leaked DLCs, cancellation rumours, acquisition reports before official confirmation, trademark/rating filings, insider claims.
EXCLUDE: reviews, confirmed releases, earnings reports, general industry news not specific to "${publisher}".`;

  try {
    const completion = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    });
    const raw = completion.choices[0]?.message?.content ?? '';
    const parsed = JSON.parse(raw) as { leak_indices?: number[] };
    const indices = (parsed.leak_indices ?? [])
      .filter((i): i is number => typeof i === 'number' && i >= 1 && i <= candidates.length)
      .map(i => i - 1); // convert to 0-based
    return indices;
  } catch {
    return [];
  }
}

// Returns active leaks for a publisher (from DB)
export async function getActiveLeaks(publisherName: string): Promise<LeakRecord[]> {
  const pub = await prisma.publisher.findFirst({ where: { name: publisherName } });
  if (!pub) return [];

  const rows = await prisma.leak.findMany({
    where: { publisherId: pub.id, status: 'active' },
    orderBy: { confidence: 'desc' },
    take: 10,
  });

  return rows.map(dbRowToRecord);
}

// Ingest a single leak (classify via AI, upsert to DB)
export async function ingestLeak(payload: IngestLeakPayload): Promise<LeakRecord> {
  const pub = await prisma.publisher.findFirst({ where: { name: payload.publisher } });

  // Check if already ingested
  const existing = await prisma.leak.findUnique({ where: { externalId: payload.externalId } });
  const corrobCount = existing ? existing.corrobCount + 1 : 1;

  const classified = await classifyLeak(
    payload.rawText,
    payload.sourceTier,
    payload.publishedAt,
    corrobCount,
  );

  const data = {
    publisherId: pub?.id ?? null,
    claimType: classified.claimType,
    claimSpecificity: classified.claimSpecificity,
    summary: classified.summary,
    sourceId: payload.sourceId,
    sourceTier: payload.sourceTier,
    confidence: classified.confidence,
    corrobCount,
    publishedAt: new Date(payload.publishedAt),
  };

  const row = await prisma.leak.upsert({
    where: { externalId: payload.externalId },
    update: { ...data, corrobCount },
    create: { externalId: payload.externalId, ...data },
  });

  await upsertSourceAccuracy(payload.sourceId, payload.sourceTier);

  return dbRowToRecord(row);
}

// Update leak status (confirmed / denied / expired)
export async function updateLeakStatus(id: number, status: LeakStatus): Promise<LeakRecord | null> {
  const existing = await prisma.leak.findUnique({ where: { id } });
  if (!existing) return null;

  const row = await prisma.leak.update({
    where: { id },
    data: {
      status,
      confirmedAt: status === 'confirmed' ? new Date() : existing.confirmedAt,
    },
  });

  if (status === 'confirmed' || status === 'denied') {
    await updateAccuracyStats(existing.sourceId, status);
  }

  return dbRowToRecord(row);
}

// Scrape RSS gaming news feeds for leaks/rumours mentioning a publisher.
// Uses LLM to identify genuine leaks rather than keyword filtering.
export async function scrapeRSSLeaks(publisher: string): Promise<number> {
  const parser = new Parser({ timeout: 8000 });
  const thirtyDaysAgo = Date.now() - 30 * 86400 * 1000;

  // Fetch known game names so articles referencing games (not just the publisher) are caught
  const pubRecord = await prisma.publisher.findFirst({
    where: { name: publisher },
    include: { games: { select: { name: true }, take: 20 } },
  });
  const searchTerms = [
    publisher.toLowerCase(),
    ...(pubRecord?.games ?? []).map(g => g.name.toLowerCase()),
  ];

  const candidates: (CandidateArticle & { feedName: string })[] = [];

  for (const feed of RSS_FEEDS) {
    let items: Parser.Item[] = [];
    try {
      const parsed = await parser.parseURL(feed.url);
      items = parsed.items ?? [];
    } catch {
      continue;
    }

    for (const item of items) {
      const title = item.title ?? '';
      const snippet = item.contentSnippet ?? item.content ?? '';
      const combined = `${title} ${snippet}`.toLowerCase();

      if (!searchTerms.some(term => combined.includes(term))) continue;

      const pubDate = item.pubDate ? new Date(item.pubDate) : new Date();
      if (pubDate.getTime() < thirtyDaysAgo) continue;

      candidates.push({
        title,
        snippet: snippet.slice(0, 300),
        source: feed.name,
        link: item.link ?? '',
        pubDate,
        feedName: feed.name,
      });

      if (candidates.length >= 25) break;
    }

    if (candidates.length >= 25) break;
  }

  if (candidates.length === 0) return 0;

  const leakIndices = await identifyLeaksWithLLM(publisher, candidates);
  let ingested = 0;

  for (const idx of leakIndices) {
    const c = candidates[idx];
    const raw = (c.link || c.title).slice(0, 128);
    const externalId = `rss_${Buffer.from(raw).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 32)}`;

    const existing = await prisma.leak.findUnique({ where: { externalId } });
    if (existing) continue;

    try {
      await ingestLeak({
        publisher,
        externalId,
        rawText: `${c.title}\n${c.snippet}`.slice(0, 600),
        sourceId: `rss:${c.feedName}`,
        sourceTier: 'journalist',
        publishedAt: c.pubDate.toISOString(),
      });
      ingested++;
    } catch {
      // Skip items the classifier rejects
    }
  }

  return ingested;
}

async function upsertSourceAccuracy(sourceId: string, sourceTier: SourceTier): Promise<void> {
  const name = sourceId.replace('rss:', '').replace('esrb:', 'ESRB ').replace('uspto:', 'USPTO ').replace('court:', 'Court ');
  await prisma.sourceAccuracy.upsert({
    where: { sourceId },
    update: { totalLeaks: { increment: 1 } },
    create: { sourceId, sourceName: name, totalLeaks: 1 },
  });
}

async function updateAccuracyStats(sourceId: string, outcome: 'confirmed' | 'denied'): Promise<void> {
  await prisma.sourceAccuracy.upsert({
    where: { sourceId },
    update:
      outcome === 'confirmed'
        ? { confirmed: { increment: 1 } }
        : { denied: { increment: 1 } },
    create: { sourceId, sourceName: sourceId, confirmed: outcome === 'confirmed' ? 1 : 0, denied: outcome === 'denied' ? 1 : 0 },
  });

  const row = await prisma.sourceAccuracy.findUnique({ where: { sourceId } });
  if (row && row.totalLeaks > 0) {
    await prisma.sourceAccuracy.update({
      where: { sourceId },
      data: { accuracyPct: parseFloat(((row.confirmed / row.totalLeaks) * 100).toFixed(1)) },
    });
  }
}

function dbRowToRecord(row: {
  id: number; publisherId: number | null; externalId: string; claimType: string;
  claimSpecificity: number; summary: string; sourceId: string; sourceTier: string;
  confidence: number; corrobCount: number; status: string; publishedAt: Date;
  confirmedAt: Date | null; createdAt: Date;
}): LeakRecord {
  return {
    id: row.id,
    publisherId: row.publisherId,
    externalId: row.externalId,
    claimType: row.claimType as LeakRecord['claimType'],
    claimSpecificity: row.claimSpecificity,
    summary: row.summary,
    sourceId: row.sourceId,
    sourceTier: row.sourceTier as SourceTier,
    confidence: row.confidence,
    corrobCount: row.corrobCount,
    status: row.status as LeakStatus,
    publishedAt: row.publishedAt.toISOString(),
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
