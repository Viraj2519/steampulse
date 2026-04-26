import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { NewsSentimentData } from '../types/sentiment';
import { API_BASE } from '../utils/constants';

export function useNewsSentiment(publisher: string | null, gameName: string | null = null) {
  return useQuery<NewsSentimentData>({
    queryKey: ['news-sentiment', publisher, gameName],
    queryFn: async () => {
      const params = gameName ? `?gameName=${encodeURIComponent(gameName)}` : '';
      const { data } = await axios.get<NewsSentimentData>(
        `${API_BASE}/api/sentiment/news/${encodeURIComponent(publisher!)}${params}`,
      );
      return data;
    },
    enabled: !!publisher,
    staleTime: Infinity,
    retry: false,
  });
}
