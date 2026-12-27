import { useQuery } from '@tanstack/react-query';
import { apiService } from '../services/api';

export interface RunFilters {
  project?: string;
  provider?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  algorithm?: string;
}

/** Every stored run that matches. Pages that ask for the same runs share one download. */
export const ALL_RUNS = 50_000;

export function useRuns(filters: RunFilters = {}, enabled = true) {
  const given = Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) as RunFilters;
  return useQuery({
    queryKey: ['runs', given],
    queryFn: () => apiService.getRuns({ ...given, limit: ALL_RUNS, includeSummary: true }),
    enabled,
  });
}
