import { daysUntil } from './delivery-rules';
import { toDateKey, type DeliveryStatus } from './delivery-status.model';
import { DUE_SOON_DAYS } from './panel-rules';

/**
 * Regras puras dos alertas por e-mail (sem banco), testadas em alert-rules.spec.ts.
 * Usa a mesma régua do Painel: "vence logo" = prazo entre hoje e os próximos DUE_SOON_DAYS dias.
 */

export type AlertKind = 'overdue' | 'today' | 'soon';

export interface AlertSource {
  id: string;
  status: DeliveryStatus;
  dueDate: Date | string;
  assigneeId: string | null;
  assigneeName: string | null;
  unitId: string;
  unitName: string;
  obligation: string;
  /** Competência no formato MM/AAAA. */
  competence: string;
}

export interface AlertItem extends Omit<AlertSource, 'dueDate'> {
  dueDate: string;
  kind: AlertKind;
  /** Dias até o prazo (negativo = atrasada há N dias). */
  days: number;
}

export interface Recipient {
  id: string;
  name: string;
  email: string;
}

export interface Coordinator extends Recipient {
  unitIds: string[];
}

export interface Digest {
  recipient: Recipient;
  audience: 'assignee' | 'coordination';
  items: AlertItem[];
}

/** Classifica a entrega para o alerta, ou null se não precisa de aviso (concluída ou prazo distante). */
export function classify(d: AlertSource, today: string): AlertItem | null {
  if (d.status === 'COMPLETED') return null;
  const days = daysUntil(d.dueDate, today);
  if (days > DUE_SOON_DAYS) return null;
  const kind: AlertKind = days < 0 ? 'overdue' : days === 0 ? 'today' : 'soon';
  return { ...d, dueDate: toDateKey(d.dueDate), kind, days };
}

/** Só envia para e-mails reais: ignora formatos inválidos e o domínio fictício dos usuários de teste. */
export function isDeliverableEmail(email: string | null | undefined): email is string {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !/\.(local|test|example|invalid)$/i.test(email);
}

const ORDER: Record<AlertKind, number> = { overdue: 0, today: 1, soon: 2 };

/** Atrasadas primeiro (as mais antigas no topo), depois as de hoje, depois as próximas por data. */
export function sortAlerts(items: AlertItem[]): AlertItem[] {
  return [...items].sort(
    (a, b) => ORDER[a.kind] - ORDER[b.kind] || a.days - b.days || a.unitName.localeCompare(b.unitName, 'pt-BR'),
  );
}

export function countKinds(items: AlertItem[]) {
  return {
    overdue: items.filter((i) => i.kind === 'overdue').length,
    today: items.filter((i) => i.kind === 'today').length,
    soon: items.filter((i) => i.kind === 'soon').length,
  };
}

/**
 * Monta um e-mail por pessoa:
 * - cada responsável recebe as entregas atribuídas a ele;
 * - a coordenação (quem vê todas as entregas) recebe o resumo dos estabelecimentos vinculados,
 *   já incluindo as próprias — por isso quem é coordenação não recebe também o e-mail individual.
 */
export function buildDigests(
  sources: AlertSource[],
  assignees: Recipient[],
  coordinators: Coordinator[],
  today: string,
): Digest[] {
  const items = sources.map((s) => classify(s, today)).filter((i): i is AlertItem => i !== null);
  const coordIds = new Set(coordinators.map((c) => c.id));
  const digests: Digest[] = [];

  for (const c of coordinators) {
    if (!isDeliverableEmail(c.email)) continue;
    const units = new Set(c.unitIds);
    const mine = items.filter((i) => units.has(i.unitId));
    if (mine.length) digests.push({ recipient: c, audience: 'coordination', items: sortAlerts(mine) });
  }

  for (const a of assignees) {
    if (coordIds.has(a.id) || !isDeliverableEmail(a.email)) continue;
    const mine = items.filter((i) => i.assigneeId === a.id);
    if (mine.length) digests.push({ recipient: a, audience: 'assignee', items: sortAlerts(mine) });
  }

  return digests;
}
