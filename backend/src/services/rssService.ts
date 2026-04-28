import Parser from 'rss-parser';
import { RSS_FEEDS } from '../utils/rssFeedList';
import { NewsHeadline, NewsSentimentData } from '../types/sentiment';
import { scoreTexts } from './nlpService';

const parser = new Parser({ timeout: 8000 });
const newsCache = new Map<string, NewsSentimentData>();
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

interface RawItem {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  text: string;
}

export async function fetchLatestNews(): Promise<NewsSentimentData> {
  const cached = newsCache.get('__latest__');
  if (cached) return cached;

  const rawItems: RawItem[] = [];

  await Promise.allSettled(
    RSS_FEEDS.map(async (feed) => {
      try {
        const result = await parser.parseURL(feed.url);
        const cutoff = Date.now() - THIRTY_DAYS_MS;
        for (const item of result.items ?? []) {
          const pubDate = item.pubDate ? new Date(item.pubDate).getTime() : Date.now();
          if (pubDate < cutoff) continue;
          rawItems.push({
            title: item.title ?? '',
            source: feed.name,
            url: item.link ?? '',
            publishedAt: item.pubDate ?? new Date().toISOString(),
            text: `${item.title ?? ''} ${item.contentSnippet ?? ''}`,
          });
        }
      } catch {}
    }),
  );

  rawItems.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const top12 = rawItems.slice(0, 12);
  const scores = await scoreTexts(top12.map(h => h.text), 'financial');

  const headlines: NewsHeadline[] = top12.map((h, i) => ({
    title: h.title,
    source: h.source,
    url: h.url,
    publishedAt: h.publishedAt,
    sentiment: scores[i].label,
    sentimentScore: Math.round(scores[i].score * 100) / 100,
  }));

  const data: NewsSentimentData = { publisherName: 'all', headlines, sentimentAvg: 0 };
  newsCache.set('__latest__', data);
  return data;
}

export async function fetchNewsSentiment(publisher: string, gameName?: string): Promise<NewsSentimentData> {
  const key = `${publisher.toLowerCase()}::${(gameName ?? '').toLowerCase()}`;
  const cached = newsCache.get(key);
  if (cached) return cached;

  const lowerPublisher = publisher.toLowerCase();
  const lowerGame = (gameName ?? '').toLowerCase();
  const rawItems: RawItem[] = [];

  await Promise.allSettled(
    RSS_FEEDS.map(async (feed) => {
      try {
        const result = await parser.parseURL(feed.url);
        const cutoff = Date.now() - THIRTY_DAYS_MS;

        for (const item of result.items ?? []) {
          const text = `${item.title ?? ''} ${item.contentSnippet ?? ''}`;
          const lowerText = text.toLowerCase();
          const matchesPublisher = lowerText.includes(lowerPublisher);
          const matchesGame = lowerGame !== '' && lowerText.includes(lowerGame);
          if (!matchesPublisher && !matchesGame) continue;

          const pubDate = item.pubDate ? new Date(item.pubDate).getTime() : Date.now();
          if (pubDate < cutoff) continue;

          rawItems.push({
            title: item.title ?? '',
            source: feed.name,
            url: item.link ?? '',
            publishedAt: item.pubDate ?? new Date().toISOString(),
            text,
          });
        }
      } catch {
        // skip malformed feeds silently
      }
    }),
  );

  rawItems.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const top20 = rawItems.slice(0, 20);

  const scores = await scoreTexts(top20.map(h => h.text), 'financial');

  const headlines: NewsHeadline[] = top20.map((h, i) => ({
    title: h.title,
    source: h.source,
    url: h.url,
    publishedAt: h.publishedAt,
    sentiment: scores[i].label,
    sentimentScore: Math.round(scores[i].score * 100) / 100,
  }));

  const sentimentAvg =
    headlines.length > 0
      ? Math.round((headlines.reduce((s, h) => s + h.sentimentScore, 0) / headlines.length) * 100) / 100
      : 0;

  const data: NewsSentimentData = { publisherName: publisher, headlines, sentimentAvg };
  newsCache.set(key, data);
  return data;
}
