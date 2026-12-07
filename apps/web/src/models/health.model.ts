import { http } from './http';

export interface Health {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  checkedAt: string;
}

export const HealthModel = {
  fetch: () => http<Health>('/health'),
};
