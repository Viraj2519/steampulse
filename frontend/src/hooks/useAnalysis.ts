import { useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { AnalysisReport, AnalyzePayload } from '../types/analysis';
import { API_BASE } from '../utils/constants';

export function useAnalysis() {
  return useMutation<AnalysisReport, Error, AnalyzePayload>({
    mutationFn: async (payload) => {
      const { data } = await axios.post<AnalysisReport>(`${API_BASE}/api/analyze`, payload);
      return data;
    },
    retry: false,
  });
}
