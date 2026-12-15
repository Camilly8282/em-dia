import { describe, expect, it } from 'vitest';
import { canUpdateDelivery, daysUntil, defaultCompetence } from './delivery-rules';

describe('defaultCompetence', () => {
  it('é o mês anterior ao atual', () => {
    expect(defaultCompetence('2026-12-07')).toEqual({ month: 11, year: 2026 });
  });
  it('em janeiro volta para dezembro do ano anterior', () => {
    expect(defaultCompetence('2027-01-15')).toEqual({ month: 12, year: 2026 });
  });
});

describe('daysUntil', () => {
  it('conta dias até o prazo e negativos para atrasos', () => {
    expect(daysUntil('2026-12-10', '2026-12-07')).toBe(3);
    expect(daysUntil('2026-12-07', '2026-12-07')).toBe(0);
    expect(daysUntil(new Date('2026-12-05T00:00:00Z'), '2026-12-07')).toBe(-2);
  });
});

describe('canUpdateDelivery', () => {
  const delivery = { assigneeId: 'aux', unitId: 'F1' };
  it('responsável com deliveries.update pode', () => {
    expect(canUpdateDelivery({ id: 'aux', permissions: ['deliveries.update'], unitIds: [] }, delivery)).toBe(true);
  });
  it('outro auxiliar não pode', () => {
    expect(canUpdateDelivery({ id: 'x', permissions: ['deliveries.update'], unitIds: ['F1'] }, delivery)).toBe(false);
  });
  it('coordenador só pode nas filiais vinculadas', () => {
    const perms = ['deliveries.update', 'deliveries.view_all'];
    expect(canUpdateDelivery({ id: 'c', permissions: perms, unitIds: ['F1'] }, delivery)).toBe(true);
    expect(canUpdateDelivery({ id: 'c', permissions: perms, unitIds: ['F2'] }, delivery)).toBe(false);
  });
  it('quem criou pode, mesmo atribuída a outra pessoa', () => {
    expect(canUpdateDelivery({ id: 'aux2', permissions: ['deliveries.update'], unitIds: [] }, { ...delivery, createdById: 'aux2' })).toBe(true);
  });
  it('sem deliveries.update ninguém pode, nem o responsável', () => {
    expect(canUpdateDelivery({ id: 'aux', permissions: [], unitIds: ['F1'] }, delivery)).toBe(false);
  });
});
