import axios from 'axios';
import prisma from '../../../database/client';
import { MentionPoint, RedditSentimentData } from '../types/sentiment';
import { scoreText } from '../utils/sentimentScorer';

const PULLPUSH_BASE = 'https://api.pullpush.io/reddit/search/submission/';
const SUBREDDITS = 'GamingLeaksAndRumours,games,pcgaming';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function buildVelocity(
  posts: Array<{ created_utc: number }>,
  startEpoch: number,
): MentionPoint[] {
  const buckets = new Map<string, number>();
  for (let i = 0; i < 30; i++) {
    const key = new Date((startEpoch + i * 86400) * 1000).toISOString().slice(0, 10);
    buckets.set(key, 0);
  }
  for (const post of posts) {
    const key = new Date(post.created_utc * 1000).toISOString().slice(0, 10);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
}

function detectSpike(mentionsPerDay: MentionPoint[]): { detected: boolean; date: string | null } {
  let spikeDate: string | null = null;
  for (let i = 6; i < mentionsPerDay.length; i++) {
    const windowAvg = mentionsPerDay.slice(i - 6, i).reduce((s, p) => s + p.count, 0) / 6;
    if (windowAvg > 0 && mentionsPerDay[i].count > 2 * windowAvg) {
      spikeDate = mentionsPerDay[i].date;
    }
  }
  return { detected: spikeDate !== null, date: spikeDate };
}

function emptyResponse(publisher: string): RedditSentimentData {
  const now = Math.floor(Date.now() / 1000);
  return {
    publisherName: publisher,
    mentionsPerDay: buildVelocity([], now - 30 * 86400),
    totalMentions: 0,
    sentimentAvg: 0,
    spikeDetected: false,
    spikeDate: null,
  };
}

export async function fetchRedditSentiment(
  publisher: string,
  publisherId: number | null,
): Promise<RedditSentimentData> {
  if (publisherId !== null) {
    const sixHoursAgo = new Date(Date.now() - CACHE_TTL_MS);
    try {
      const row = await prisma.signalHistory.findFirst({
        where: {
          publisherId,
          signalType: 'reddit_sentiment',
          timestamp: { gte: sixHoursAgo },
        },
        orderBy: { timestamp: 'desc' },
      });
      if (row?.metadata) return row.metadata as unknown as RedditSentimentData;
    } finally {}
  }

  const now = Math.floor(Date.now() / 1000);
  const thirtyDaysAgo = now - 30 * 86400;

  let posts: Array<{ title: string; created_utc: number }> = [];
  try {
    const response = await axios.get(PULLPUSH_BASE, {
      params: { q: publisher, subreddit: SUBREDDITS, after: thirtyDaysAgo, before: now, size: 100 },
      timeout: 10000,
    });
    posts = response.data?.data ?? [];
  } catch {
    return emptyResponse(publisher);
  }

  const mentionsPerDay = buildVelocity(posts, thirtyDaysAgo);
  const spike = detectSpike(mentionsPerDay);
  const sentimentAvg =
    posts.length > 0
      ? Math.round((posts.reduce((s, p) => s + scoreText(p.title), 0) / posts.length) * 100) / 100
      : 0;

  const data: RedditSentimentData = {
    publisherName: publisher,
    mentionsPerDay,
    totalMentions: posts.length,
    sentimentAvg,
    spikeDetected: spike.detected,
    spikeDate: spike.date,
  };

  if (publisherId !== null) {
    try {
      await prisma.signalHistory.create({
        data: {
          publisherId,
          signalType: 'reddit_sentiment',
          value: sentimentAvg,
          metadata: JSON.parse(JSON.stringify(data)),
        },
      });
    } finally {}
  }

  return data;
}
