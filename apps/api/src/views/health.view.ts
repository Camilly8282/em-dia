import type { HealthState } from '../models/health.model';

/** View (presenter): define o JSON exposto ao cliente. */
export const HealthView = {
  render(state: HealthState) {
    return {
      status: state.database ? 'ok' : 'degraded',
      database: state.database ? 'up' : 'down',
      checkedAt: state.checkedAt.toISOString(),
    };
  },
};
