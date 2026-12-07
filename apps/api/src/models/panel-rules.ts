import type { Recurrence } from '@prisma/client';
import { daysUntil } from './delivery-rules';
import { isOverdue, type DeliveryStatus } from './delivery-status.model';
import { dueDateFor } from './due-date.model';

/** Regras puras do Painel de demandas (sem banco), testadas em panel-rules.spec.ts. */

/** "Vence logo": não concluída e com prazo entre hoje e os próximos 7 dias. */
export const DUE_SOON_DAYS = 7;

export type Situation = 'overdue' | 'due_soon' | 'unassigned';

interface Item {
  status: DeliveryStatus;
  dueDate: Date | string;
  assigneeId: string | null;
}

export function isDueSoon(d: Item, today: string): boolean {
  if (d.status === 'COMPLETED') return false;
  const days = daysUntil(d.dueDate, today);
  return days >= 0 && days <= DUE_SOON_DAYS;
}

export function matchesSituation(d: Item, s: Situation, today: string): boolean {
  if (s === 'overdue') return isOverdue(d, today);
  if (s === 'due_soon') return isDueSoon(d, today);
  return !d.assigneeId;
}

export interface PanelSummary {
  total: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  overdue: number;
  dueSoon: number;
  unassigned: number;
}

export function panelSummary(items: Item[], today: string): PanelSummary {
  const s: PanelSummary = { total: items.length, completed: 0, inProgress: 0, notStarted: 0, overdue: 0, dueSoon: 0, unassigned: 0 };
  for (const d of items) {
    if (d.status === 'COMPLETED') s.completed++;
    else if (d.status === 'IN_PROGRESS') s.inProgress++;
    else s.notStarted++;
    if (isOverdue(d, today)) s.overdue++;
    if (isDueSoon(d, today)) s.dueSoon++;
    if (!d.assigneeId) s.unassigned++;
  }
  return s;
}

export interface BreakdownRow {
  id: string | null;
  name: string;
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
}

/** Agrupa por responsável, empresa etc. (barras "X de Y"). Ordena por nome. */
export function breakdown<T extends Item>(
  items: T[],
  keyOf: (d: T) => { id: string | null; name: string },
  today: string,
): BreakdownRow[] {
  const map = new Map<string, BreakdownRow>();
  for (const d of items) {
    const k = keyOf(d);
    const row = map.get(k.id ?? '') ?? { id: k.id, name: k.name, total: 0, completed: 0, inProgress: 0, overdue: 0 };
    row.total++;
    if (d.status === 'COMPLETED') row.completed++;
    if (d.status === 'IN_PROGRESS') row.inProgress++;
    if (isOverdue(d, today)) row.overdue++;
    map.set(k.id ?? '', row);
  }
  // "Sem responsável"/"Sem cliente" (id nulo) por último.
  return [...map.values()].sort((a, b) => (a.id === null ? 1 : 0) - (b.id === null ? 1 : 0) || a.name.localeCompare(b.name, 'pt-BR'));
}

export interface DeadlineRow {
  obligationTypeId: string;
  name: string;
  dueDate: string;
  /** Competências envolvidas (normalmente uma só), "MM/AAAA". */
  competences: string[];
  total: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  overdue: number;
  /** Dias até o prazo (negativo = passou). */
  daysToDue: number;
}

/**
 * "Obrigações do mês": uma linha por obrigação + data de vencimento, em ordem de prazo.
 * É a lista do painel da coordenação e também alimenta o calendário.
 */
export function deadlines<T extends Item & { obligationTypeId: string; obligationName: string; competence: string }>(
  items: T[],
  today: string,
): DeadlineRow[] {
  const map = new Map<string, DeadlineRow>();
  for (const d of items) {
    const due = typeof d.dueDate === 'string' ? d.dueDate.slice(0, 10) : d.dueDate.toISOString().slice(0, 10);
    const k = `${due}|${d.obligationTypeId}`;
    const row =
      map.get(k) ??
      ({
        obligationTypeId: d.obligationTypeId,
        name: d.obligationName,
        dueDate: due,
        competences: [],
        total: 0,
        completed: 0,
        inProgress: 0,
        notStarted: 0,
        overdue: 0,
        daysToDue: daysUntil(due, today),
      } satisfies DeadlineRow);
    row.total++;
    if (d.status === 'COMPLETED') row.completed++;
    else if (d.status === 'IN_PROGRESS') row.inProgress++;
    else row.notStarted++;
    if (isOverdue(d, today)) row.overdue++;
    if (!row.competences.includes(d.competence)) row.competences.push(d.competence);
    map.set(k, row);
  }
  return [...map.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name, 'pt-BR'));
}

/** Contagem por nome, para frases como "DAM 42 · ISSQN 35" ou "Jade 4 · Kaylanne 1". */
export function countBy<T>(items: T[], nameOf: (d: T) => string) {
  const map = new Map<string, number>();
  for (const d of items) map.set(nameOf(d), (map.get(nameOf(d)) ?? 0) + 1);
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

/** Trimestral vale nas competências 03, 06, 09 e 12; anual, na 12; mensal, em todas. */
export function appliesTo(recurrence: Recurrence, month: number): boolean {
  if (recurrence === 'QUARTERLY') return month % 3 === 0;
  if (recurrence === 'ANNUAL') return month === 12;
  return true;
}

export interface GenerationPlan {
  toCreate: { unitId: string; obligationTypeId: string; dueDate: string; assigneeId: string | null }[];
  /** Já existia demanda desta obrigação para o estabelecimento na competência. */
  existing: number;
  /** Tipos sem regra de prazo (dia do vencimento): precisam ser lançados à mão. */
  withoutRule: string[];
  /** Tipos que não se aplicam a esta competência (trimestral/anual). */
  notApplicable: string[];
}

/**
 * Plano de geração das demandas de uma competência: cada estabelecimento ativo × cada tipo ativo
 * que se aplica ao mês e tem regra de prazo. Não duplica o que já existe. Responsável = o do estabelecimento.
 */
export function planGeneration(
  units: { id: string; responsibleId: string | null }[],
  types: { id: string; name: string; dueDay: number | null; dueMonthOffset: number; recurrence: Recurrence }[],
  existingKeys: Set<string>,
  competence: { month: number; year: number },
): GenerationPlan {
  const plan: GenerationPlan = { toCreate: [], existing: 0, withoutRule: [], notApplicable: [] };
  for (const t of types) {
    if (!appliesTo(t.recurrence, competence.month)) {
      plan.notApplicable.push(t.name);
      continue;
    }
    const dueDate = dueDateFor(t, competence);
    if (!dueDate) {
      plan.withoutRule.push(t.name);
      continue;
    }
    for (const u of units) {
      if (existingKeys.has(generationKey(u.id, t.id))) {
        plan.existing++;
        continue;
      }
      plan.toCreate.push({ unitId: u.id, obligationTypeId: t.id, dueDate, assigneeId: u.responsibleId });
    }
  }
  return plan;
}

export const generationKey = (unitId: string, obligationTypeId: string) => `${unitId}|${obligationTypeId}`;
