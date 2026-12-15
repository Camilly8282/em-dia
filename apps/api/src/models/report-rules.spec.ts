import { describe, expect, it } from 'vitest';
import { countSituations, monthSpan, situationOf } from './report-rules';

const today = '2026-12-15';

describe('situationOf', () => {
  it('concluída no dia do prazo conta como no prazo', () => {
    // 2026-12-10 23:30 em Manaus = 2026-12-11 03:30 UTC: ainda é dia 10 em Manaus
    const r = situationOf({ status: 'COMPLETED', dueDate: '2026-12-10', completedAt: new Date('2026-12-11T03:30:00Z') }, today);
    expect(r).toEqual({ situation: 'COMPLETED_ON_TIME', daysLate: 0 });
  });

  it('concluída depois do prazo conta os dias de atraso', () => {
    const r = situationOf({ status: 'COMPLETED', dueDate: '2026-12-10', completedAt: new Date('2026-12-12T15:00:00Z') }, today);
    expect(r).toEqual({ situation: 'COMPLETED_LATE', daysLate: 2 });
  });

  it('não concluída: atrasada após o prazo, pendente até o prazo', () => {
    expect(situationOf({ status: 'IN_PROGRESS', dueDate: '2026-12-10', completedAt: null }, today)).toEqual({
      situation: 'OVERDUE',
      daysLate: 5,
    });
    expect(situationOf({ status: 'NOT_STARTED', dueDate: today, completedAt: null }, today)).toEqual({
      situation: 'PENDING',
      daysLate: 0,
    });
  });
});

describe('countSituations', () => {
  it('soma por situação e calcula % no prazo', () => {
    const c = countSituations([
      { situation: 'COMPLETED_ON_TIME' },
      { situation: 'COMPLETED_ON_TIME' },
      { situation: 'COMPLETED_ON_TIME' },
      { situation: 'COMPLETED_LATE' },
      { situation: 'OVERDUE' },
      { situation: 'PENDING' },
    ]);
    expect(c).toEqual({ total: 6, completed: 4, completedOnTime: 3, completedLate: 1, pending: 1, overdue: 1, onTimeRate: 75 });
    expect(countSituations([]).onTimeRate).toBeNull();
  });
});

describe('monthSpan', () => {
  it('cobre do primeiro dia do mês inicial ao fim do mês final', () => {
    const s = monthSpan('2026-11', '2026-12');
    expect(s.gte.toISOString().slice(0, 10)).toBe('2026-11-01');
    expect(s.lt.toISOString().slice(0, 10)).toBe('2027-01-01');
  });
});
