import { daysUntil } from './delivery-rules';
import { todayInManaus, toDateKey, type DeliveryStatus } from './delivery-status.model';

/** Regras puras do relatório de entregas (sem banco), testadas em report-rules.spec.ts. */

/** Situação final da entrega no relatório. */
export type ReportSituation = 'COMPLETED_ON_TIME' | 'COMPLETED_LATE' | 'OVERDUE' | 'PENDING';

export interface ReportSource {
  status: DeliveryStatus;
  dueDate: Date | string;
  completedAt: Date | null;
}

/** Data (AAAA-MM-DD, fuso de Manaus) em que a entrega foi concluída. */
export const completedDay = (completedAt: Date | null) => (completedAt ? todayInManaus(completedAt) : null);

export function situationOf(d: ReportSource, today: string): { situation: ReportSituation; daysLate: number } {
  const due = toDateKey(d.dueDate);
  if (d.status === 'COMPLETED') {
    const done = completedDay(d.completedAt);
    // Sem data de conclusão registrada (dado antigo): considera no prazo.
    const late = done ? Math.max(0, -daysUntil(due, done)) : 0;
    return { situation: late > 0 ? 'COMPLETED_LATE' : 'COMPLETED_ON_TIME', daysLate: late };
  }
  const late = Math.max(0, -daysUntil(due, today));
  return { situation: late > 0 ? 'OVERDUE' : 'PENDING', daysLate: late };
}

export interface ReportCounts {
  total: number;
  completed: number;
  completedOnTime: number;
  completedLate: number;
  pending: number;
  overdue: number;
  /** % concluídas no prazo sobre as concluídas (null se nenhuma concluída). */
  onTimeRate: number | null;
}

export function countSituations(items: { situation: ReportSituation }[]): ReportCounts {
  const n = (s: ReportSituation) => items.filter((i) => i.situation === s).length;
  const completedOnTime = n('COMPLETED_ON_TIME');
  const completedLate = n('COMPLETED_LATE');
  const completed = completedOnTime + completedLate;
  return {
    total: items.length,
    completed,
    completedOnTime,
    completedLate,
    pending: n('PENDING'),
    overdue: n('OVERDUE'),
    onTimeRate: completed ? Math.round((completedOnTime / completed) * 100) : null,
  };
}

/** Intervalo de datas [início, fim) a partir de meses AAAA-MM (inclusive nas duas pontas). */
export function monthSpan(from: string, to: string): { gte: Date; lt: Date } {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return { gte: new Date(Date.UTC(fy, fm - 1, 1)), lt: new Date(Date.UTC(ty, tm, 1)) };
}
