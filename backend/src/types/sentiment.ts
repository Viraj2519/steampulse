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
