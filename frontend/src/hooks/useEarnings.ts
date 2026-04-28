import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { EarningsData } from '../types/earnings';
import { API_BASE } from '../utils/constants';

export function useEarnings(ticker: string | null) {
  return useQuery<EarningsData>({
    queryKey: ['earnings', ticker],
    queryFn: async () => {
      const { data } = await axios.get<EarningsData>(`${API_BASE}/api/financials/${encodeURIComponent(ticker!)}`);
      return data;
    },
    enabled: !!ticker,
    staleTime: 7 * 24 * 60 * 60 * 1000,
    retry: false,
  });
}
