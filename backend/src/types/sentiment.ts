export interface MentionPoint {
  date: string;
  count: number;
}

export interface RedditSentimentData {
  publisherName: string;
  mentionsPerDay: MentionPoint[];
  totalMentions: number;
  sentimentAvg: number;
  spikeDetected: boolean;
  spikeDate: string | null;
}

export interface NewsHeadline {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
}

export interface NewsSentimentData {
  publisherName: string;
  headlines: NewsHeadline[];
  sentimentAvg: number;
}
