import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { LeakRecord, LeaksResponse, LeakStatus } from '../types/leak';
import { API_BASE } from '../utils/constants';

export interface LeaksData {
  leaks: LeakRecord[];
  scanning: boolean;
}

export function useLeaks(publisher: string | null) {
  return useQuery<LeaksData>({
    queryKey: ['leaks', publisher],
    queryFn: async () => {
      const { data } = await axios.get<LeaksResponse>(
        `${API_BASE}/api/leaks/${encodeURIComponent(publisher!)}`,
      );
      return { leaks: data.leaks, scanning: data.scanning ?? false };
    },
    enabled: !!publisher,
    staleTime: 5 * 60 * 1000,
    // Poll every 3 s while the backend is running the LLM scan
    refetchInterval: query => (query.state.data?.scanning ? 3000 : false),
    retry: false,
  });
}

export function useScrapeLeaks(publisher: string | null) {
  const queryClient = useQueryClient();
  return useMutation<{ ingested: number; scanning: boolean }>({
    mutationFn: async () => {
      const { data } = await axios.post<{ ingested: number; scanning: boolean }>(
        `${API_BASE}/api/leaks/scrape/${encodeURIComponent(publisher!)}`,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaks', publisher] });
    },
  });
}

export function useUpdateLeakStatus() {
  const queryClient = useQueryClient();
  return useMutation<LeakRecord, Error, { id: number; status: LeakStatus; publisher: string }>({
    mutationFn: async ({ id, status }) => {
      const { data } = await axios.patch<LeakRecord>(`${API_BASE}/api/leaks/${id}/status`, { status });
      return data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['leaks', variables.publisher] });
    },
  });
}
