import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { StockResponse } from '../types/stock';
import { API_BASE } from '../utils/constants';

export function useStockData(ticker: string | null | undefined) {
  return useQuery<StockResponse>({
    queryKey: ['stock', ticker],
    queryFn: async () => {
      const { data } = await axios.get<StockResponse>(`${API_BASE}/api/stock/${ticker}`);
      return data;
    },
    enabled: !!ticker,
    staleTime: 1000 * 60 * 60 * 4,
    retry: false,
  });
}
