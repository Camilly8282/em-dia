import { useQuery } from '@tanstack/react-query';
import { HealthModel } from '../models/health.model';

export type ApiState = 'checking' | 'online' | 'offline';

/** Controller: busca dados na Model e entrega à View um estado já pronto. */
export function useHealthController(): { state: ApiState; checkedAt?: string } {
  const q = useQuery({ queryKey: ['health'], queryFn: HealthModel.fetch, retry: false });
  if (q.isLoading) return { state: 'checking' };
  if (q.isError || q.data?.status !== 'ok') return { state: 'offline' };
  return { state: 'online', checkedAt: q.data.checkedAt };
}
