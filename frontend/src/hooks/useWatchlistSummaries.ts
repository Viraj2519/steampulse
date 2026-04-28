import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { API_BASE } from '../utils/constants';

export interface WatchlistSummary {
  appId: number;
  name: string;
  currentPlayers: number;
  healthGrade: string | null;
}

export function useWatchlistSummaries(appIds: number[]) {
  return useQuery<WatchlistSummary[]>({
    queryKey: ['watchlist-summaries', appIds.join(',')],
    queryFn: async () => {
      if (appIds.length === 0) return [];
      const { data } = await axios.get(`${API_BASE}/api/watchlist/summaries`, {
        params: { appIds: appIds.join(',') },
      });
      return data;
    },
    enabled: appIds.length > 0,
    staleTime: 2 * 60 * 1000,
    retry: false,
  });
}
