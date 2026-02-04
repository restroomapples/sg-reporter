import { useQuery, useMutation } from '@tanstack/react-query';
import * as api from '../lib/api.js';

export function useShotGridSchema() {
  return useQuery({
    queryKey: ['shotgrid-schema'],
    queryFn: api.fetchSchema,
    staleTime: 1000 * 60 * 60, // 1 hour
  });
}

export function useReportQuery(config, enabled = true) {
  return useQuery({
    queryKey: ['report', config],
    queryFn: () => api.executeReport(config),
    enabled: enabled && !!config?.entityType,
  });
}

export function useExportCSV() {
  return useMutation({
    mutationFn: api.exportToCSV,
  });
}

export function useExportExcel() {
  return useMutation({
    mutationFn: api.exportToExcel,
  });
}
