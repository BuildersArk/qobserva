import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiService } from '../../services/api';

/** Saves an algorithm name and refreshes everything that shows it. */
export function useNameAlgorithm() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ runIds, name }: { runIds: string[]; name: string }) => apiService.setAlgorithm(runIds, name),
    onSuccess: () => Promise.all(['run', 'runs', 'algorithms'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
}
