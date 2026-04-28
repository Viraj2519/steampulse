import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { NewsSentimentData } from '../types/sentiment';
import { API_BASE } from '../utils/constants';

export function useLatestNews() {
  return useQuery<NewsSentimentData>({
    queryKey: ['news', 'latest'],
    queryFn: async () => {
      const { data } = await axios.get<NewsSentimentData>(`${API_BASE}/api/news/latest`);
      return data;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
