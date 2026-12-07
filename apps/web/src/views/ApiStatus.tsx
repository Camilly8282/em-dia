import type { ApiState } from '../controllers/useHealthController';

const LABEL: Record<ApiState, string> = {
  checking: 'verificando…',
  online: 'online',
  offline: 'indisponível',
};

/** View: só apresenta; não busca dados nem decide regras. */
export function ApiStatus({ state }: { state: ApiState }) {
  return <p role="status">API: {LABEL[state]}</p>;
}
