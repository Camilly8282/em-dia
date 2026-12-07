import { describe, expect, it } from 'vitest';
import { isOverdue, summarize, todayInManaus } from './delivery-status.model';

describe('isOverdue', () => {
  it('pendente com prazo vencido é atrasada', () => {
    expect(isOverdue({ status: 'IN_PROGRESS', dueDate: '2026-12-01' }, '2026-12-07')).toBe(true);
  });
  it('no dia do prazo ainda não é atrasada', () => {
    expect(isOverdue({ status: 'NOT_STARTED', dueDate: '2026-12-07' }, '2026-12-07')).toBe(false);
  });
  it('concluída nunca é atrasada', () => {
    expect(isOverdue({ status: 'COMPLETED', dueDate: '2026-01-01' }, '2026-12-07')).toBe(false);
  });
});

describe('summarize', () => {
  it('pendente = não concluída; atrasada é subconjunto de pendente', () => {
    const s = summarize(
      [
        { status: 'COMPLETED', dueDate: '2026-12-01' },
        { status: 'NOT_STARTED', dueDate: '2026-12-01' },
        { status: 'IN_PROGRESS', dueDate: '2026-12-20' },
      ],
      '2026-12-07',
    );
    expect(s).toEqual({ total: 3, completed: 1, pending: 2, overdue: 1 });
  });
});

describe('todayInManaus', () => {
  it('usa o fuso de Manaus (UTC-4), não UTC', () => {
    expect(todayInManaus(new Date('2026-12-08T02:00:00Z'))).toBe('2026-12-07');
  });
});
