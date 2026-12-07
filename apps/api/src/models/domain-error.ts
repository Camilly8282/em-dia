/** Erro de regra de negócio, sem conhecimento de HTTP. O filtro global traduz para o status adequado. */
export type DomainErrorKind = 'not_found' | 'conflict' | 'invalid' | 'forbidden' | 'rate_limited';

export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    message: string,
  ) {
    super(message);
  }
}

/** Traduz violação de unicidade do Prisma (P2002) em conflito legível. */
export function uniqueViolation(e: unknown, message: string): never {
  if (typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002') {
    throw new DomainError('conflict', message);
  }
  throw e;
}

/** Compara dois objetos e devolve só os campos alterados — usado na auditoria. */
export function diff<T extends Record<string, unknown>>(before: T, after: Partial<T>) {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const [k, v] of Object.entries(after)) {
    if (v === undefined) continue;
    const old = before[k];
    if (JSON.stringify(old) !== JSON.stringify(v)) changes[k] = { from: old ?? null, to: v };
  }
  return changes;
}
