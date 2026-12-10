import { describe, expect, it } from 'vitest';
import { buildDigests, classify, isDeliverableEmail, sortAlerts, type AlertSource } from './alert-rules';

const today = '2026-12-10';
const src = (over: Partial<AlertSource>): AlertSource => ({
  id: 'd1',
  status: 'NOT_STARTED',
  dueDate: today,
  assigneeId: 'u1',
  assigneeName: 'Ana',
  unitId: 'f1',
  unitName: 'Filial 1',
  obligation: 'ISSQN',
  competence: '11/2026',
  ...over,
});

describe('classify', () => {
  it('separa atrasada, vence hoje e vence logo', () => {
    expect(classify(src({ dueDate: '2026-12-08' }), today)).toMatchObject({ kind: 'overdue', days: -2 });
    expect(classify(src({ dueDate: today }), today)).toMatchObject({ kind: 'today', days: 0 });
    expect(classify(src({ dueDate: '2026-12-17' }), today)).toMatchObject({ kind: 'soon', days: 7 });
  });

  it('ignora concluídas e prazos além de 7 dias', () => {
    expect(classify(src({ status: 'COMPLETED', dueDate: '2026-12-01' }), today)).toBeNull();
    expect(classify(src({ dueDate: '2026-12-18' }), today)).toBeNull();
  });
});

describe('isDeliverableEmail', () => {
  it('aceita e-mail real e recusa os fictícios de teste', () => {
    expect(isDeliverableEmail('denise@gmail.com')).toBe(true);
    expect(isDeliverableEmail('admin@emdia.local')).toBe(false);
    expect(isDeliverableEmail('sem-arroba')).toBe(false);
    expect(isDeliverableEmail(null)).toBe(false);
  });
});

describe('sortAlerts', () => {
  it('põe atrasadas mais antigas primeiro, depois hoje, depois próximas', () => {
    const items = [
      classify(src({ id: 'a', dueDate: '2026-12-12' }), today)!,
      classify(src({ id: 'b', dueDate: today }), today)!,
      classify(src({ id: 'c', dueDate: '2026-12-09' }), today)!,
      classify(src({ id: 'd', dueDate: '2026-12-01' }), today)!,
    ];
    expect(sortAlerts(items).map((i) => i.id)).toEqual(['d', 'c', 'b', 'a']);
  });
});

describe('buildDigests', () => {
  const sources = [
    src({ id: 'x1', assigneeId: 'u1', unitId: 'f1', dueDate: '2026-12-05' }),
    src({ id: 'x2', assigneeId: 'u2', unitId: 'f2', dueDate: today }),
    src({ id: 'x3', assigneeId: null, assigneeName: null, unitId: 'f1', dueDate: '2026-12-11' }),
    src({ id: 'x4', assigneeId: 'u1', unitId: 'f1', dueDate: '2027-01-30' }), // longe: sem aviso
  ];
  const assignees = [
    { id: 'u1', name: 'Ana', email: 'ana@gmail.com' },
    { id: 'u2', name: 'Bia', email: 'bia@emdia.local' }, // fictício: não recebe
    { id: 'c1', name: 'Coord', email: 'coord@gmail.com' },
  ];
  const coordinators = [{ id: 'c1', name: 'Coord', email: 'coord@gmail.com', unitIds: ['f1'] }];

  it('responsável recebe só as dele; coordenação recebe as dos seus estabelecimentos', () => {
    const ds = buildDigests(sources, assignees, coordinators, today);
    const byEmail = Object.fromEntries(ds.map((d) => [d.recipient.email, d]));
    expect(Object.keys(byEmail).sort()).toEqual(['ana@gmail.com', 'coord@gmail.com']);
    expect(byEmail['ana@gmail.com'].audience).toBe('assignee');
    expect(byEmail['ana@gmail.com'].items.map((i) => i.id)).toEqual(['x1']);
    expect(byEmail['coord@gmail.com'].audience).toBe('coordination');
    expect(byEmail['coord@gmail.com'].items.map((i) => i.id)).toEqual(['x1', 'x3']);
  });

  it('não manda e-mail vazio', () => {
    expect(buildDigests([src({ dueDate: '2027-03-01' })], assignees, coordinators, today)).toEqual([]);
  });
});
