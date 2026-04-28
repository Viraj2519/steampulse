import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { API_BASE } from '../utils/constants';

export interface TrendingGame {
  id: number;
  name: string;
  header_image: string;
}

export function useTrending() {
  return useQuery<TrendingGame[]>({
    queryKey: ['trending'],
    queryFn: async () => {
      const { data } = await axios.get<TrendingGame[]>(`${API_BASE}/api/trending`);
      return data;
    },
    staleTime: 15 * 60 * 1000,
    retry: false,
  });
}
