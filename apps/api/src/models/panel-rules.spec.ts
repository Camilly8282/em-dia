import { describe, expect, it } from 'vitest';
import { appliesTo, breakdown, countBy, deadlines, generationKey, isDueSoon, matchesSituation, panelSummary, planGeneration } from './panel-rules';

const today = '2026-12-07';
const d = (status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED', dueDate: string, assigneeId: string | null = 'u1') => ({
  status,
  dueDate,
  assigneeId,
});

describe('panelSummary', () => {
  it('conta status, atraso, vence logo e sem responsável', () => {
    const s = panelSummary(
      [
        d('COMPLETED', '2026-12-01'),
        d('IN_PROGRESS', '2026-12-05'), // atrasada
        d('NOT_STARTED', '2026-12-10', null), // vence logo, sem responsável
        d('NOT_STARTED', '2026-12-20'),
      ],
      today,
    );
    expect(s).toEqual({ total: 4, completed: 1, inProgress: 1, notStarted: 2, overdue: 1, dueSoon: 1, unassigned: 1 });
  });
});

describe('isDueSoon / matchesSituation', () => {
  it('vence hoje e em até 7 dias; concluída nunca', () => {
    expect(isDueSoon(d('NOT_STARTED', '2026-12-07'), today)).toBe(true);
    expect(isDueSoon(d('NOT_STARTED', '2026-12-14'), today)).toBe(true);
    expect(isDueSoon(d('NOT_STARTED', '2026-12-15'), today)).toBe(false);
    expect(isDueSoon(d('COMPLETED', '2026-12-08'), today)).toBe(false);
    expect(isDueSoon(d('NOT_STARTED', '2026-12-06'), today)).toBe(false); // já atrasada
  });
  it('filtra por situação', () => {
    expect(matchesSituation(d('NOT_STARTED', '2026-12-01'), 'overdue', today)).toBe(true);
    expect(matchesSituation(d('COMPLETED', '2026-12-01'), 'overdue', today)).toBe(false);
    expect(matchesSituation(d('NOT_STARTED', '2026-12-30', null), 'unassigned', today)).toBe(true);
  });
});

describe('breakdown', () => {
  it('agrupa por nome, com "sem responsável" por último', () => {
    const items = [
      { ...d('IN_PROGRESS', '2026-12-30'), who: { id: 'b', name: 'Bia' } },
      { ...d('COMPLETED', '2026-12-01', null), who: { id: null, name: 'Sem responsável' } },
      { ...d('NOT_STARTED', '2026-12-01'), who: { id: 'a', name: 'Ana' } },
      { ...d('NOT_STARTED', '2026-12-30'), who: { id: 'a', name: 'Ana' } },
    ];
    const rows = breakdown(items, (i) => i.who, today);
    expect(rows.map((r) => r.name)).toEqual(['Ana', 'Bia', 'Sem responsável']);
    expect(rows[0]).toEqual({ id: 'a', name: 'Ana', total: 2, completed: 0, inProgress: 0, overdue: 1 });
    expect(rows[1].inProgress).toBe(1);
    expect(rows[2].completed).toBe(1);
  });

  it('obrigações do mês por prazo e contagem por nome', () => {
    const base = { obligationTypeId: 't1', obligationName: 'DAM', competence: '11/2026' };
    const rows = deadlines(
      [
        { ...d('COMPLETED', '2026-12-10'), ...base },
        { ...d('NOT_STARTED', '2026-12-10'), ...base },
        { ...d('IN_PROGRESS', '2026-12-03'), ...base, obligationTypeId: 't2', obligationName: 'Fechamento' },
      ],
      today,
    );
    expect(rows.map((r) => [r.dueDate, r.name, r.total])).toEqual([
      ['2026-12-03', 'Fechamento', 1],
      ['2026-12-10', 'DAM', 2],
    ]);
    expect(rows[0]).toMatchObject({ overdue: 1, inProgress: 1, daysToDue: -4 });
    expect(rows[1]).toMatchObject({ completed: 1, notStarted: 1, daysToDue: 3, competences: ['11/2026'] });
    expect(countBy(['DAM', 'ISSQN', 'DAM'], (x) => x)).toEqual([
      { name: 'DAM', count: 2 },
      { name: 'ISSQN', count: 1 },
    ]);
  });
});

describe('appliesTo', () => {
  it('mensal sempre, trimestral em 3/6/9/12, anual em 12', () => {
    expect(appliesTo('MONTHLY', 5)).toBe(true);
    expect(appliesTo('QUARTERLY', 6)).toBe(true);
    expect(appliesTo('QUARTERLY', 7)).toBe(false);
    expect(appliesTo('ANNUAL', 12)).toBe(true);
    expect(appliesTo('ANNUAL', 11)).toBe(false);
  });
});

describe('planGeneration', () => {
  const units = [
    { id: 'u1', responsibleId: 'r1' },
    { id: 'u2', responsibleId: null },
  ];
  const types = [
    { id: 't1', name: 'DAM', dueDay: 10, dueMonthOffset: 1, recurrence: 'MONTHLY' as const },
    { id: 't2', name: 'Manual', dueDay: null, dueMonthOffset: 1, recurrence: 'MONTHLY' as const },
    { id: 't3', name: 'Anual', dueDay: 30, dueMonthOffset: 3, recurrence: 'ANNUAL' as const },
  ];

  it('cria o que falta, não duplica e explica o que ficou de fora', () => {
    const plan = planGeneration(units, types, new Set([generationKey('u1', 't1')]), { month: 11, year: 2026 });
    expect(plan.toCreate).toEqual([{ unitId: 'u2', obligationTypeId: 't1', dueDate: '2026-12-10', assigneeId: null }]);
    expect(plan.existing).toBe(1);
    expect(plan.withoutRule).toEqual(['Manual']);
    expect(plan.notApplicable).toEqual(['Anual']);
  });

  it('anual entra na competência 12 com o responsável do estabelecimento', () => {
    const plan = planGeneration(units, [types[2]], new Set(), { month: 12, year: 2026 });
    expect(plan.toCreate).toEqual([
      { unitId: 'u1', obligationTypeId: 't3', dueDate: '2027-03-30', assigneeId: 'r1' },
      { unitId: 'u2', obligationTypeId: 't3', dueDate: '2027-03-30', assigneeId: null },
    ]);
  });
});
