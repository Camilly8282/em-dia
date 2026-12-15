import { toDateKey } from './delivery-status.model';

/** Regras puras de entregas (sem banco), testadas em delivery-rules.spec.ts. */

/**
 * Competência padrão do painel: o mês anterior ao atual, porque as obrigações de uma
 * competência vencem, em geral, no mês seguinte (ex.: em dez/2026 trabalha-se a competência 11/2026).
 */
export function defaultCompetence(today: string): { month: number; year: number } {
  const [y, m] = today.split('-').map(Number);
  return m === 1 ? { month: 12, year: y - 1 } : { month: m - 1, year: y };
}

/** Dias entre hoje e o prazo (negativo = já passou). Datas no formato AAAA-MM-DD. */
export function daysUntil(dueDate: Date | string, today: string): number {
  const due = Date.parse(`${toDateKey(dueDate)}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  return Math.round((due - now) / 86_400_000);
}

export interface Actor {
  id: string;
  permissions: string[];
  unitIds: string[];
}

/** A entrega é "minha": fui eu que criei ou foi atribuída a mim. */
export function isOwnDelivery(actor: Actor, d: { assigneeId: string | null; createdById?: string | null }): boolean {
  return d.assigneeId === actor.id || (!!d.createdById && d.createdById === actor.id);
}

/**
 * Pode atualizar a entrega quem tem `deliveries.update` e:
 * - é o responsável por ela ou quem a criou; ou
 * - tem `deliveries.view_all` e a entrega é de uma filial vinculada a ele.
 */
export function canUpdateDelivery(
  actor: Actor,
  d: { assigneeId: string | null; unitId: string; createdById?: string | null },
): boolean {
  if (!actor.permissions.includes('deliveries.update')) return false;
  if (isOwnDelivery(actor, d)) return true;
  return actor.permissions.includes('deliveries.view_all') && actor.unitIds.includes(d.unitId);
}
