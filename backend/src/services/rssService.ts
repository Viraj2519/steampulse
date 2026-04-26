import Parser from 'rss-parser';
import { RSS_FEEDS } from '../utils/rssFeedList';
import { NewsHeadline, NewsSentimentData } from '../types/sentiment';
import { scoreText, scoreLabel } from '../utils/sentimentScorer';

const parser = new Parser({ timeout: 8000 });
const newsCache = new Map<string, NewsSentimentData>();
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function fetchNewsSentiment(publisher: string, gameName?: string): Promise<NewsSentimentData> {
  const key = `${publisher.toLowerCase()}::${(gameName ?? '').toLowerCase()}`;
  const cached = newsCache.get(key);
  if (cached) return cached;

  const headlines: NewsHeadline[] = [];
  const lowerPublisher = publisher.toLowerCase();
  const lowerGame = (gameName ?? '').toLowerCase();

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

          const score = scoreText(text);
          headlines.push({
            title: item.title ?? '',
            source: feed.name,
            url: item.link ?? '',
            publishedAt: item.pubDate ?? new Date().toISOString(),
            sentiment: scoreLabel(score),
            sentimentScore: Math.round(score * 100) / 100,
          });
        }
      } catch {
        // skip malformed feeds silently
      }
    }),
  );

  headlines.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const top20 = headlines.slice(0, 20);

  const sentimentAvg =
    top20.length > 0
      ? Math.round((top20.reduce((s, h) => s + h.sentimentScore, 0) / top20.length) * 100) / 100
      : 0;

  const data: NewsSentimentData = { publisherName: publisher, headlines: top20, sentimentAvg };
  newsCache.set(key, data);
  return data;
}
