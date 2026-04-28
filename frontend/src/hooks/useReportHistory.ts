import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { AnalysisReport } from '../types/analysis';
import { API_BASE } from '../utils/constants';

export interface SavedReport {
  id: number;
  gameName: string;
  healthGrade: string;
  reportJson: AnalysisReport;
  createdAt: string;
}

export function useReportHistory(publisher: string | null) {
  return useQuery<SavedReport[]>({
    queryKey: ['report-history', publisher],
    queryFn: async () => {
      if (!publisher) return [];
      const { data } = await axios.get(
        `${API_BASE}/api/reports/${encodeURIComponent(publisher)}`,
      );
      return data;
    },
    enabled: !!publisher,
    staleTime: 60_000,
    retry: false,
  });
}
