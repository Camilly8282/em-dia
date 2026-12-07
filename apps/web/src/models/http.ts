/** Erro da API com status HTTP (a View decide como exibir). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Disparado quando a sessão expira; o roteador escuta e manda para o login. */
export const UNAUTHORIZED_EVENT = 'emdia:unauthorized';
/** Disparado quando a API exige a troca da senha temporária. */
export const PASSWORD_CHANGE_EVENT = 'emdia:password-change-required';

/** Model: único ponto de acesso HTTP à API. */
export async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.startsWith('/auth/login')) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    if (res.status === 403 && body.code === 'PASSWORD_CHANGE_REQUIRED') {
      window.dispatchEvent(new Event(PASSWORD_CHANGE_EVENT));
    }
    throw new ApiError(res.status, body.message ?? `Erro ${res.status}`, body.code);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

/** Monta query string ignorando valores vazios. */
export function qs(params: Record<string, string | number | boolean | undefined | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}
