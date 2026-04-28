import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { SearchResult, GameDetails } from '../types/game';
import { API_BASE } from '../utils/constants';

export function useGameSearch(query: string) {
  return useQuery<SearchResult[]>({
    queryKey: ['search', query],
    queryFn: async () => {
      const { data } = await axios.get<SearchResult[]>(`${API_BASE}/api/search`, {
        params: { q: query },
      });
      return data;
    },
    enabled: query.trim().length >= 2,
    staleTime: 30_000,
  });
}

export function useGameDetails(appId: number | null) {
  return useQuery<GameDetails>({
    queryKey: ['game', appId],
    queryFn: async () => {
      const { data } = await axios.get<GameDetails>(`${API_BASE}/api/game/${appId}`);
      return data;
    },
    enabled: appId !== null,
    retry: (failureCount, error) => {
      if (axios.isAxiosError(error) && error.response?.status === 404) return false;
      return failureCount < 1;
    },
  });
}
