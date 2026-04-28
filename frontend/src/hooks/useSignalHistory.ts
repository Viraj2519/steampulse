import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { API_BASE } from '../utils/constants';

export interface SignalPoint {
  timestamp: string;
  value: number;
}

export function useSignalHistory(
  publisher: string | null,
  type: 'player_count' | 'rsi' | 'sentiment_score' = 'player_count',
  days = 30,
) {
  return useQuery<SignalPoint[]>({
    queryKey: ['signal-history', publisher, type, days],
    queryFn: async () => {
      const { data } = await axios.get(
        `${API_BASE}/api/signals/${encodeURIComponent(publisher!)}/history`,
        { params: { type, days } },
      );
      return data;
    },
    enabled: !!publisher,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
}
