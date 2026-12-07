export type DeliveryStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export const TIMEZONE = 'America/Manaus';

/** Data de hoje (AAAA-MM-DD) no fuso America/Manaus. */
export function todayInManaus(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(now);
}

/** Converte Date (coluna DATE, em UTC) ou string para AAAA-MM-DD. */
export function toDateKey(d: Date | string): string {
  return typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10);
}

/** Atrasada = não concluída e hoje ultrapassou o prazo. */
export function isOverdue(
  d: { status: DeliveryStatus; dueDate: Date | string },
  today: string = todayInManaus(),
): boolean {
  return d.status !== 'COMPLETED' && today > toDateKey(d.dueDate);
}

export interface Summary {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
}

export function summarize(
  items: { status: DeliveryStatus; dueDate: Date | string }[],
  today: string = todayInManaus(),
): Summary {
  const completed = items.filter((i) => i.status === 'COMPLETED').length;
  return {
    total: items.length,
    completed,
    pending: items.length - completed,
    overdue: items.filter((i) => isOverdue(i, today)).length,
  };
}
